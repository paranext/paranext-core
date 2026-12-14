import { CSSProperties, Fragment, ReactNode, useEffect, useRef, useState } from 'react';
import { addDragStateListener, removeDragStateListener } from 'rc-dock';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  isRunningInWebView,
  shouldSuppressFocusReturn,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { PaneTab } from './power-tab.types';
import { stopArrowKeys } from './power-tab-key-events.util';

type PowerTabOverflowMenuProps = {
  /** The tabs the bar does not draw, in the group's order */
  listedTabs: PaneTab[];
  /** How many of the listed tabs come before the bar's run in the group's order */
  listedBeforeRunCount: number;
  /** The overflow button's accessible name and tooltip text */
  label: string;
  /** Style of the count in the button */
  countStyle: CSSProperties;
  /** Icon of the overflow button */
  moreIcon?: ReactNode;
  /** Names this bar on its list, so the bar can tell its own list from another group's */
  listOwnerId: string;
  /** The tab group's classes, put on the list so group-scoped styles reach it */
  popupClassName?: string;
  /** Called when a row is chosen */
  onSelectTab: (key: string, event: Event) => void;
  /** Moves focus to a tab once it is drawn in the bar; called for the tab picked from the list */
  focusTab: (key: string) => void;
};

/**
 * The overflow button of Power mode's tab list and the list of the tabs the bar does not draw. Its
 * state (list open, tooltip open) lives only while it is rendered, so it starts closed each time
 * tabs begin to overflow.
 */
export function PowerTabOverflowMenu({
  listedTabs,
  listedBeforeRunCount,
  label,
  countStyle,
  moreIcon,
  listOwnerId,
  popupClassName,
  onSelectTab,
  focusTab,
}: PowerTabOverflowMenuProps) {
  const [isListOpen, setIsListOpen] = useState(false);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);

  // Set only while the closing list hands focus back to the overflow button. The tooltip reads any
  // focus as a reason to open, but the pointer is wherever the list was used, so no pointer leave
  // would ever close that tooltip again; its request to open is ignored meanwhile.
  const isFocusReturningFromListRef = useRef(false);
  // The tab picked from the list being closed, if any; cleared whenever the list opens
  const pickedKeyRef = useRef<string | undefined>(undefined);
  // Runs just before Radix moves focus back to the button, which it does not after a press outside
  // the list. A pick sends focus to the picked tab instead; any other close lets it return to the
  // button, and the flag then marks that return for the rest of the task: it is cleared once the
  // task's synchronous work is done, so a later focus or hover always shows the tooltip
  const onListCloseAutoFocus = (event: Event) => {
    const pickedKey = pickedKeyRef.current;
    if (pickedKey !== undefined) {
      // A pick sends focus to the picked tab instead of the button
      event.preventDefault();
      if (!shouldSuppressFocusReturn(document, isRunningInWebView())) focusTab(pickedKey);
      return;
    }
    isFocusReturningFromListRef.current = true;
    queueMicrotask(() => {
      isFocusReturningFromListRef.current = false;
    });
  };
  const setListOpen = (open: boolean) => {
    if (open) pickedKeyRef.current = undefined;
    // A request to open the tooltip while the list was open must not take effect once it closes
    if (!open) setIsTooltipOpen(false);
    setIsListOpen(open);
  };
  const onTooltipOpenChange = (open: boolean) => {
    if (!open || !isFocusReturningFromListRef.current) setIsTooltipOpen(open);
  };
  // A tab can be dragged out of the overflow list by its row. The list stays mounted while the drag
  // runs, because unmounting the row's header would cancel the drag; it is hidden meanwhile (see
  // the stylesheet) and closes when the drag ends, however it ends.
  useEffect(() => {
    if (!isListOpen) return undefined;

    // rc-dock reports a press anywhere in the bar, the overflow button included, as a drag state
    // change with a scope of `null` when it is released, even when no drag started; so only an end
    // that follows a start closes the list
    let hasDragStarted = false;
    const onDragStateChange = (scope: unknown) => {
      if (scope) hasDragStarted = true;
      else if (hasDragStarted) {
        // As any close of the list does (see `setListOpen`)
        setIsTooltipOpen(false);
        setIsListOpen(false);
      }
    };
    addDragStateListener(onDragStateChange);
    return () => removeDragStateListener(onDragStateChange);
  }, [isListOpen]);

  const listedCount = listedTabs.length;
  // Marks that place in the group's order. Not a menu item, so the list's keyboard navigation passes
  // over it.
  const divider = <li className="power-tab-overflow-divider" aria-hidden="true" />;

  return (
    <div className="dock-nav-operations">
      {/* Not modal: a modal menu would stop pointer events on the rest of the window, where a
          tab dragged from a row has to be dropped */}
      <DropdownMenu open={isListOpen} onOpenChange={setListOpen} modal={false}>
        <TooltipProvider>
          {/* Never shown while the list is open, so it cannot cover the list */}
          <Tooltip open={isTooltipOpen && !isListOpen} onOpenChange={onTooltipOpenChange}>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                {/* A plain button, not the library's: the measuring row copies its box through
                    `.power-tab-overflow-button-layout`, and it is the Radix trigger */}
                <button
                  type="button"
                  className="dock-nav-more power-tab-overflow-button"
                  aria-label={label}
                  // The list opens on the press and takes focus. rc-dock's panel moves focus to
                  // its tab bar on a click inside the panel while focus is outside it, which
                  // would close the list again as the click lands, so the click stops here.
                  onClick={(event) => event.stopPropagation()}
                >
                  {moreIcon}
                  <span className="power-tab-overflow-count" style={countStyle} aria-hidden="true">
                    {listedCount}
                  </span>
                </button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent className="power-tab-overflow-tooltip" side="bottom">
              {label}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <DropdownMenuContent
          className={`dock-dropdown dock-dropdown-menu power-tab-overflow-list ${popupClassName ?? ''}`.trim()}
          align="end"
          data-power-tab-overflow-owner={listOwnerId}
          // The list's keys are its own, though React bubbles them to rc-dock's tab bar
          onKeyDown={stopArrowKeys}
          onCloseAutoFocus={onListCloseAutoFocus}
        >
          <ul role="none">
            {listedTabs.map((tab, index) => (
              <Fragment key={tab.key}>
                {index === listedBeforeRunCount && divider}
                <DropdownMenuItem
                  asChild
                  onSelect={(event) => {
                    pickedKeyRef.current = tab.key;
                    onSelectTab(tab.key, event);
                  }}
                >
                  <li className="dock-dropdown-menu-item" data-tab-key={tab.key}>
                    {tab.header}
                  </li>
                </DropdownMenuItem>
              </Fragment>
            ))}
            {listedBeforeRunCount === listedCount && divider}
          </ul>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export default PowerTabOverflowMenu;
