import {
  isValidElement,
  KeyboardEvent,
  ReactNode,
  SyntheticEvent,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
} from 'react';
import { DockContextType } from 'rc-dock';
import {
  formatReplacementString,
  isLocalizeKey,
  LocalizeKey,
  resolveLocalizedString,
} from 'platform-bible-utils';
import { isRunningInWebView, shouldSuppressFocusReturn } from 'platform-bible-react';
import { useLocalizedStrings } from '@renderer/hooks/papi-hooks';
import { PowerTabOverflowMenu } from './power-tab-overflow-menu.component';
import { PaneTab } from './power-tab.types';
import { stopArrowKeys } from './power-tab-key-events.util';
import { useTabListMetrics } from './use-tab-list-metrics.hook';
import { useTabRun } from './use-tab-run.hook';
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

const OVERFLOW_BUTTON_LABEL_KEY: LocalizeKey = '%tab_overflowList_button_label%';

/**
 * Frames a keyboard-activated tab's focus request keeps trying after the first, while rc-dock has
 * not drawn the tab in the bar yet; it gives up after that rather than take focus much later
 */
export const FOCUS_RETRY_FRAMES = 10;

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

/** The title text rc-dock's tab data carries for a tab: `tabTitle` from our `TabInfo` */
function getTabTitle(tabData: unknown): string {
  if (typeof tabData !== 'object' || !tabData || !('tabTitle' in tabData)) return '';
  return typeof tabData.tabTitle === 'string' ? tabData.tabTitle : '';
}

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
    isLocalizeKey(text) ? resolveLocalizedString(localizedStrings[text], '') : text,
  );

  const foundActiveIndex = tabs.findIndex((tab) => tab.key === activeKey);
  // With no active tab among them (briefly, while tabs change), the run is decided from the first
  // tab
  const activeIndex = Math.max(0, foundActiveIndex);

  const { metrics, refs, elements } = useTabListMetrics({
    tabKeys: tabs.map((tab) => tab.key),
    titles,
  });
  // The active tab's close button takes room only while a tab is active and rc-dock draws one,
  // which it does for any truthy `closable`
  const activeData = dockContext.find(activeKey ?? '');
  const reserveCloseRoom =
    foundActiveIndex >= 0 && !!activeData && 'closable' in activeData && !!activeData.closable;
  const run = useTabRun({ tabs, activeIndex, metrics, reserveCloseRoom });
  const { isOverflowing } = run;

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
      const tab = Array.from(elements.current.list?.children ?? []).find(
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

  // Names this bar's overflow list among the groups', which all draw one in the page
  const listOwnerId = useId();
  // Whether keyboard focus is inside this bar's overflow list, tracked from focus events because
  // the list is gone by the time the bar stops overflowing. When the last listed tab closes, the
  // overflow menu unmounts with focus inside it and its own focus return never runs, so focus would
  // fall to the page; it goes to the bar's Tab stop instead.
  const isFocusInOverflowListRef = useRef(false);
  useEffect(() => {
    const isInList = (target: EventTarget | null) =>
      target instanceof Element &&
      !!target.closest(`[data-power-tab-overflow-owner="${listOwnerId}"]`);
    const onFocusIn = (event: FocusEvent) => {
      isFocusInOverflowListRef.current = isInList(event.target);
    };
    // Focus leaving for nowhere while the row is still in the page is a real leave; the row being
    // removed is not, and must still count as focus in the list
    const onFocusOut = (event: FocusEvent) => {
      if (
        !event.relatedTarget &&
        event.target instanceof Node &&
        event.target.isConnected &&
        isInList(event.target)
      )
        isFocusInOverflowListRef.current = false;
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, [listOwnerId]);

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
    // A chord with a modifier is not a tab-bar key. It is not handled, and not left to bubble to
    // rc-dock's handler on the bar either, which would step among the drawn tabs only. The browser's
    // default action stays.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) event.stopPropagation();
      return;
    }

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
    const bar = elements.current.nav?.closest<HTMLElement>('.dock-bar');
    if (bar) dockContext.navigateToPanel(bar, event.key);
    event.preventDefault();
    event.stopPropagation();
  };

  // The bar is one Tab stop: the active tab, or the first drawn tab when none of them is active.
  // Arrow keys, Home and End move between the tabs.
  const tabStopKey = shownTabs.some((tab) => tab.key === activeKey) ? activeKey : shownTabs[0]?.key;

  // Runs after every render, but acts only on the render where overflowing turns false
  const wasOverflowingRef = useRef(isOverflowing);
  useEffect(() => {
    const stoppedOverflowing = wasOverflowingRef.current && !isOverflowing;
    wasOverflowingRef.current = isOverflowing;
    if (!stoppedOverflowing) return;

    const hadFocusInList = isFocusInOverflowListRef.current;
    isFocusInOverflowListRef.current = false;
    if (
      hadFocusInList &&
      tabStopKey !== undefined &&
      !shouldSuppressFocusReturn(document, isRunningInWebView())
    )
      focusTabButton(tabStopKey);
  });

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
          // The tab's place among all tabs of the group, not only the drawn ones
          aria-posinset={tabs.indexOf(tab) + 1}
          aria-setsize={tabs.length}
          tabIndex={tab.key === tabStopKey ? 0 : -1}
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

  return (
    <div
      ref={refs.nav}
      className="dock-nav power-tab-nav"
      data-overflowing={isOverflowing ? '' : undefined}
    >
      <div ref={refs.wrap} className="dock-nav-wrap">
        <div ref={refs.list} className="dock-nav-list">
          {shownTabs.map(renderTab)}
        </div>
      </div>
      {isOverflowing && (
        <PowerTabOverflowMenu
          listedTabs={listedTabs}
          // Where the bar's tabs sit among the listed ones: rows for tabs before the run come first
          listedBeforeRunCount={run.start}
          label={overflowButtonLabel}
          countStyle={countStyle}
          moreIcon={moreIcon}
          listOwnerId={listOwnerId}
          popupClassName={popupClassName}
          onSelectTab={onTabClick}
          focusTab={focusTabButton}
        />
      )}

      <div ref={refs.extra} className="dock-extra-content">
        {extra}
      </div>
      {/* What sets each tab's floor, for tabs drawn or not: the icon's box, the title capped at
          the floor's length, and the header's padding. Also the active tab's close button room and
          the overflow button. Not painted and not in the layout. */}
      <div ref={refs.probeRow} className="power-tab-floor-probes" aria-hidden="true">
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
