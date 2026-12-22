/**
 * The filter bar a tool's list shares with every other tool's: one row of `<filter> <scope><search>
 * <up> <down> <view options>`, and below it, after any filter change, a row that steps back through
 * the earlier filters one at a time.
 *
 * - The filter narrows what is listed (which comments, which terms); the scope says where from
 *   (verse, chapter, book). Both are small dropdowns with a check on the one in use.
 * - The search applies what is typed after a pause, as one filter step.
 * - Up and down step through the list; a tool that does not step leaves them out.
 * - The view options (⋮) hold, in order: the tool's own choices that come first (such as which list
 *   it shows), an Edit flyout (undo, redo, copy), then the view options under a View label.
 *
 * The back row closes with its ✕ and comes back with the next filter change; closing it keeps the
 * history, so every earlier filter can still be stepped back to.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from 'platform-bible-react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  EllipsisVertical,
  Maximize2,
  Pencil,
  Search,
  TextSearch,
  X,
} from 'lucide-react';
import {
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { OPEN_FIND_COMMAND } from '../simple-editor-toolbar.component';
import { useCombinedEditorConnections } from './combined-editor.context';

const STRINGS = {
  filters: 'Filters',
  filterChanged: 'Filter changed',
  backToPreviousFilter: 'Back to previous filter',
  closeBackRow: 'Close',
  edit: 'Edit',
  find: 'Find',
};

// #region Filter history

/** A tool's filter, every filter before it (latest last), and whether the back row is closed. */
export type FilterHistoryState<T> = {
  current: T;
  history: readonly T[];
  isRowClosed?: boolean;
};

/** Changes the filter to `next`, keeping the one before; the back row shows again. */
export function pushFilter<T>(
  state: FilterHistoryState<T>,
  next: T,
  isSame: (a: T, b: T) => boolean,
): FilterHistoryState<T> {
  if (isSame(next, state.current)) return state;
  return { current: next, history: [...state.history, state.current] };
}

/** Brings back the filter before the current one. */
export function stepBackFilter<T>(state: FilterHistoryState<T>): FilterHistoryState<T> {
  const previous = state.history.at(-1);
  if (previous === undefined) return state;
  return { ...state, current: previous, history: state.history.slice(0, -1) };
}

/**
 * A tool's filter with its history. `isSame` must keep its identity across renders (a module-level
 * function).
 */
export function useFilterHistory<T extends object>(first: T, isSame: (a: T, b: T) => boolean) {
  const [state, setState] = useState<FilterHistoryState<T>>({ current: first, history: [] });
  const apply = useCallback(
    (patch: Partial<T>) =>
      setState((current) => pushFilter(current, { ...current.current, ...patch }, isSame)),
    [isSame],
  );
  const stepBack = useCallback(() => setState(stepBackFilter), []);
  const closeRow = useCallback(
    () => setState((current) => ({ ...current, isRowClosed: true })),
    [],
  );
  return {
    filter: state.current,
    apply,
    stepBack,
    closeRow,
    /** Whether the back row shows. */
    canGoBack: state.history.length > 0 && !state.isRowClosed,
    /** For a tool that changes its filter itself (and may step back for the user). */
    setState,
  };
}

// #endregion

// #region The bar's parts

/** A filter or scope dropdown: its value, and its choices as {@link FilterChoice}s. */
export type ToolFilter = {
  /** What it filters, for screen readers (its value is what shows). */
  name: string;
  value: string;
  /** Read after the value, such as how many are listed. */
  detail?: string;
  choices: ReactNode;
  /** Whether its trigger is as tall as the search field, an easier target than the compact one. */
  isTall?: boolean;
};

/** Up or down in the list. */
export type ToolStep = {
  label: string;
  icon: ReactNode;
  isDisabled: boolean;
  /** Why it can't step, in its tooltip while disabled. */
  disabledReason: string;
  onClick: () => void;
  /** Its keyboard shortcut, e.g. Alt+↓ for the list's own steps. */
  shortcut?: { keys: string; label: string };
};

/** A choice in a filter or scope dropdown: a check on the one in use, a reason on one it can't be. */
export function FilterChoice({
  isChecked,
  disabledReason,
  onSelect,
  children,
}: {
  isChecked: boolean;
  disabledReason?: string;
  onSelect: () => void;
  children: ReactNode;
}) {
  const item = (
    <DropdownMenuItem disabled={!!disabledReason} onSelect={onSelect}>
      <Check className={`tw:size-4 ${isChecked ? '' : 'tw:invisible'}`} />
      {children}
    </DropdownMenuItem>
  );
  if (!disabledReason) return item;
  // A disabled item gets no pointer events, so the span carries its reason.
  return (
    <span title={disabledReason} className="tw:block">
      {item}
    </span>
  );
}

/**
 * The Edit flyout in the view options: undo, redo, copy and the like, then Find, which opens the
 * Find tab as the editor's Edit menu does.
 */
export function EditFlyout({ children }: { children: ReactNode }) {
  const { dispatchMainMenuCommand } = useCombinedEditorConnections();
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Pencil className="tw:size-4" />
        {STRINGS.edit}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent collisionPadding={8}>
        {children}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => dispatchMainMenuCommand(OPEN_FIND_COMMAND)}>
          <TextSearch className="tw:size-4" />
          {STRINGS.find}
        </DropdownMenuItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

/** A filter's dropdown: its value, compact, with a chevron. */
export function FilterDropdown({ filter }: { filter: ToolFilter }) {
  const { name, value, detail, choices, isTall } = filter;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={`${isTall ? 'tw:h-8' : 'tw:h-6'} tw:max-w-56 tw:min-w-0 tw:shrink tw:gap-0.5 tw:px-1 tw:text-xs tw:font-medium`}
          aria-label={`${name}: ${value}${detail ? ` · ${detail}` : ''}`}
        >
          <span data-filter-value className="tw:truncate">
            {value}
          </span>
          <ChevronDown className="tw:size-3 tw:shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent collisionPadding={8} align="start">
        {choices}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The search field: applies what is typed after a pause, as one filter step. In a narrow row
 * (`expandsOver`), a click or focus widens it over the row's other controls up to the buttons at
 * its end; leaving it or Escape narrows it again, keeping what was typed.
 */
function SearchField({
  search,
  label,
  onSearch,
  ref,
  expandsOver,
}: {
  search: string;
  label: string;
  onSearch: (search: string) => void;
  ref?: Ref<HTMLDivElement>;
  /** While the row is narrow: the width the expanded field leaves at the row's end. */
  expandsOver?: () => number;
}) {
  const [value, setValue] = useState(search);
  const [endInset, setEndInset] = useState<number | undefined>(undefined);
  const isExpanded = endInset !== undefined && !!expandsOver;
  const expand = () => {
    if (expandsOver && endInset === undefined) setEndInset(expandsOver());
  };
  useEffect(() => setValue(search), [search]);
  useEffect(() => {
    if (value === search) return undefined;
    const timer = window.setTimeout(() => onSearch(value), 400);
    return () => window.clearTimeout(timer);
    // Only typing starts the pause; a new `search` from elsewhere resets the field above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    // The field keeps its place in the row while expanded, so the row's layout does not change.
    <div ref={ref} className={`tw:min-w-24 tw:flex-1 tw:basis-24 ${isExpanded ? 'tw:h-8' : ''}`}>
      <div
        className={
          isExpanded
            ? 'tw:absolute tw:start-1 tw:top-1 tw:z-10 tw:animate-in tw:bg-background tw:duration-150 tw:fade-in-0'
            : 'tw:relative'
        }
        style={isExpanded ? { insetInlineEnd: endInset } : undefined}
      >
        <Search className="tw:pointer-events-none tw:absolute tw:start-2 tw:top-2 tw:size-4 tw:text-muted-foreground" />
        <Input
          className="tw:h-8 tw:w-full tw:ps-7 tw:pe-1.5"
          placeholder={label}
          aria-label={label}
          title={label}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onFocus={expand}
          onClick={expand}
          onBlur={() => setEndInset(undefined)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && isExpanded) {
              event.preventDefault();
              event.stopPropagation();
              setEndInset(undefined);
            }
          }}
        />
      </div>
    </div>
  );
}

/**
 * For a bar kept to one row: whether its up and down show. They hide when the filter and scope
 * dropdowns would otherwise truncate, and show again once the row has room for them as well, so the
 * dropdowns only truncate (from their end, with …) once the arrows are gone. Measured, not by
 * breakpoint; a row with no width (a hidden dock tab) keeps its last answer.
 */
function useStepsFit(isOn: boolean) {
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const rowRef = useRef<HTMLDivElement>(null);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const stepsRef = useRef<HTMLDivElement>(null);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const searchRef = useRef<HTMLDivElement>(null);
  const [areStepsShown, setAreStepsShown] = useState(true);
  const [isCut, setIsCut] = useState(false);
  // The arrows' width with the gap after them, as measured while they showed.
  const stepsWidth = useRef(0);

  const measure = useCallback(() => {
    const row = rowRef.current;
    const search = searchRef.current;
    if (!isOn || !row || !search || row.clientWidth === 0) return;
    if (stepsRef.current) {
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      stepsWidth.current = stepsRef.current.offsetWidth + gap;
    }
    // How much the dropdowns' text is cut, and how much the search field has beyond its minimum.
    const overflow = [...row.querySelectorAll<HTMLElement>('[data-filter-value]')].reduce(
      (sum, value) => sum + Math.max(0, value.scrollWidth - value.clientWidth),
      0,
    );
    const slack = search.offsetWidth - (parseFloat(getComputedStyle(search).minWidth) || 0);
    setIsCut(overflow > 0);
    setAreStepsShown((wereShown) => {
      if (wereShown) return overflow === 0;
      // A pixel to spare, so a fraction of rounding cannot flip it back and forth.
      return overflow === 0 && slack >= stepsWidth.current + 1;
    });
  }, [isOn]);

  useLayoutEffect(measure);
  useEffect(() => {
    const row = rowRef.current;
    if (!isOn || !row) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [isOn, measure]);

  return {
    rowRef,
    stepsRef,
    searchRef,
    areStepsShown: !isOn || areStepsShown,
    // Narrow: the arrows are hidden or the dropdowns cut.
    isNarrow: isOn && (!areStepsShown || isCut),
  };
}

// #endregion

/** See the file's description. */
export function ToolFilterBar({
  filter,
  scope,
  search,
  searchLabel,
  onSearch,
  steps,
  viewOptionsLabel,
  viewOptions,
  keepsSelectionOnViewOptions = false,
  isOneRow = false,
  expand,
  history,
  afterSearch,
}: {
  filter: ToolFilter;
  /** Where the list is from; a list that is always from one place has none. */
  scope?: ToolFilter;
  search: string;
  searchLabel: string;
  onSearch: (search: string) => void;
  /** Up and down; left out by a tool that does not step through its list. */
  steps?: readonly ToolStep[];
  viewOptionsLabel: string;
  /** The ⋮ menu's items: see the file's description for their order. */
  viewOptions: ReactNode;
  /** Keeps a selection (such as words in the text) when the ⋮ button is pressed. */
  keepsSelectionOnViewOptions?: boolean;
  /**
   * Keeps the bar to one row at any width: narrow, the up and down hide first, then the filter and
   * scope truncate. Otherwise the filter and scope take a row of their own when narrow.
   */
  isOneRow?: boolean;
  /** An expand button before the ⋮ menu, which opens the tool in a larger view. */
  expand?: { label: string; onClick: () => void };
  history: { canGoBack: boolean; onBack: () => void; onCloseRow: () => void };
  /** More compact controls after the search, styled as the filter and scope. */
  afterSearch?: ReactNode;
}) {
  const { rowRef, stepsRef, searchRef, areStepsShown, isNarrow } = useStepsFit(isOneRow);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const endButtonsRef = useRef<HTMLDivElement>(null);
  // The expanded search leaves the expand and ⋮ buttons uncovered: their width, the row's padding
  // and a gap.
  const endInset = () => (endButtonsRef.current?.offsetWidth ?? 0) + 8;
  return (
    <>
      <div
        ref={rowRef}
        className={`tw:relative tw:flex tw:shrink-0 tw:items-center tw:gap-1 tw:border-b tw:p-1 ${isOneRow ? 'tw:flex-nowrap' : 'tw:flex-wrap'}`}
      >
        <div
          role="group"
          aria-label={STRINGS.filters}
          className="tw:flex tw:min-w-0 tw:items-center tw:text-xs tw:font-medium tw:text-muted-foreground"
        >
          <FilterDropdown filter={filter} />
          {scope && (
            <>
              <span className="tw:shrink-0 tw:px-0.5" aria-hidden>
                ·
              </span>
              <FilterDropdown filter={scope} />
            </>
          )}
        </div>
        <SearchField
          ref={searchRef}
          search={search}
          label={searchLabel}
          onSearch={onSearch}
          expandsOver={isNarrow ? endInset : undefined}
        />
        {afterSearch && (
          <div className="tw:flex tw:min-w-0 tw:items-center tw:text-xs tw:font-medium tw:text-muted-foreground">
            {afterSearch}
          </div>
        )}
        <div className="tw:ms-auto tw:flex tw:shrink-0 tw:items-center tw:gap-1">
          {areStepsShown && !!steps?.length && (
            <div ref={stepsRef} className="tw:flex tw:items-center tw:gap-1">
              {steps.map((step) => (
                // A disabled button gets no pointer events, so the span carries its tooltip.
                <span
                  key={step.label}
                  className="tw:inline-flex"
                  title={
                    step.isDisabled
                      ? step.disabledReason
                      : `${step.label}${step.shortcut ? ` (${step.shortcut.label})` : ''}`
                  }
                >
                  <Button
                    variant="ghost"
                    size="icon"
                    className="tw:size-7"
                    aria-label={step.label}
                    aria-keyshortcuts={step.shortcut?.keys}
                    disabled={step.isDisabled}
                    onClick={step.onClick}
                  >
                    {step.icon}
                  </Button>
                </span>
              ))}
            </div>
          )}
          <div ref={endButtonsRef} className="tw:flex tw:items-center tw:gap-1">
            {expand && (
              <Button
                variant="ghost"
                size="icon"
                className="tw:size-7"
                aria-label={expand.label}
                title={expand.label}
                onClick={expand.onClick}
              >
                <Maximize2 className="tw:size-4" />
              </Button>
            )}
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="tw:size-8"
                      aria-label={viewOptionsLabel}
                      onMouseDown={
                        keepsSelectionOnViewOptions ? (event) => event.preventDefault() : undefined
                      }
                    >
                      <EllipsisVertical />
                    </Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>{viewOptionsLabel}</TooltipContent>
              </Tooltip>
              <DropdownMenuContent collisionPadding={8} align="end">
                {viewOptions}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
      {history.canGoBack && (
        <div
          role="status"
          className="tw:flex tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:px-3 tw:py-1 tw:text-xs"
        >
          <span className="tw:text-muted-foreground">{STRINGS.filterChanged}</span>
          <Button
            variant="link"
            size="sm"
            className="tw:h-auto tw:p-0 tw:text-xs"
            onClick={history.onBack}
          >
            <ArrowLeft className="tw:size-3" />
            {STRINGS.backToPreviousFilter}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="tw:ms-auto tw:size-6"
            aria-label={STRINGS.closeBackRow}
            title={STRINGS.closeBackRow}
            onClick={history.onCloseRow}
          >
            <X className="tw:size-3.5" />
          </Button>
        </div>
      )}
    </>
  );
}
