/**
 * Design idea for the title bar: the reference history as a dropdown on the left half of a split
 * button whose right half is the book/chapter/verse control. The menu holds a row that saves or
 * removes the current place as a favorite, Back and Forward side by side with the places behind and
 * ahead of it, and the saved favorites. Reads and moves the scroll group's real history, as
 * `ReferenceHistoryButtons` does.
 */
import {
  getReferenceHistorySync,
  navigateReferenceHistorySync,
  onDidChangeReferenceHistory,
} from '@renderer/services/scroll-group.service';
import type { ReferenceHistory } from '@shared/services/scroll-group.service-model';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import { ArrowLeft, ArrowRight, History, Star, X } from 'lucide-react';
import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  Tooltip,
  TOOLTIP_DELAY_MS,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  useEvent,
} from 'platform-bible-react';
import { formatScrRef, type ScrollGroupId } from 'platform-bible-utils';
import {
  createContext,
  type RefObject,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

/** How many places each of the Back and Forward columns lists before its "…" row. */
const PLACES_PER_COLUMN = 3;

const TRIGGER_LABEL = 'History and favorites';

/** The favorites the history menu lists, and how it changes them. */
export type HistoryFavorites = {
  /** Saved places, in the order they were saved. */
  favorites: readonly SerializedVerseRef[];
  /** Called with the whole new list when a favorite is added or removed. */
  onFavoritesChange: (favorites: SerializedVerseRef[]) => void;
  /**
   * How the dropdown lays out the history: Back and Forward as two columns of the places that way
   * (`columns`, the default), or {@link HistorySingleColumnMenu}'s one column.
   */
  menuLayout?: 'columns' | 'singleColumn';
};

/**
 * The joined split button around the history menu and the book/chapter/verse control, which both
 * open their popovers centred under it rather than under their own half.
 */
export const SplitButtonGroupContext = createContext<RefObject<HTMLElement | null> | undefined>(
  undefined,
);

/**
 * Radix `align` and `alignOffset` that centre an open popover under the whole split button from
 * {@link SplitButtonGroupContext}. Radix ignores `alignOffset` with `align="center"`, so the popover
 * is aligned to its trigger's start and shifted by the distance from there to where a centred
 * popover starts. Measured each time it opens; Radix's collision handling still keeps it on screen.
 * Without the context, the popover keeps `fallbackAlign`.
 *
 * Give the returned `contentRef` to the popover content. It is a callback ref because Radix mounts
 * the content a render after it opens, too late for an effect that runs on opening to find it.
 */
export function useCenterUnderSplitButton<A extends string>(
  triggerRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
  fallbackAlign: A,
): { align: A | 'start'; alignOffset?: number; contentRef: (content: HTMLElement | null) => void } {
  const groupRef = useContext(SplitButtonGroupContext);
  const [alignOffset, setAlignOffset] = useState(0);
  // The content element is not mounted until the popover opens.
  // eslint-disable-next-line no-null/no-null
  const [content, setContent] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const group = groupRef?.current;
    const trigger = triggerRef.current;
    if (!isOpen || !group || !trigger || !content) return;
    const groupRect = group.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    const groupMiddle = groupRect.left + groupRect.width / 2;
    const width = content.offsetWidth;
    // In right-to-left, "start" is the trigger's right edge and the offset runs leftward.
    setAlignOffset(
      getComputedStyle(trigger).direction === 'rtl'
        ? triggerRect.right - (groupMiddle + width / 2)
        : groupMiddle - width / 2 - triggerRect.left,
    );
  }, [groupRef, triggerRef, content, isOpen]);
  return groupRef
    ? { align: 'start', alignOffset, contentRef: setContent }
    : { align: fallbackAlign, contentRef: setContent };
}

const label = (scrRef: SerializedVerseRef) => formatScrRef(scrRef, 'English');

const isSamePlace = (a: SerializedVerseRef, b: SerializedVerseRef) =>
  a.book === b.book && a.chapterNum === b.chapterNum && a.verseNum === b.verseNum;

/** The scroll group's reference history, and a way to move through it by an offset. */
function useReferenceHistory(scrollGroupId: ScrollGroupId) {
  const [history, setHistory] = useState<ReferenceHistory>(() =>
    getReferenceHistorySync(scrollGroupId),
  );
  useEvent(
    onDidChangeReferenceHistory,
    useCallback(
      (update) => {
        if (update.scrollGroupId === scrollGroupId) setHistory(update.history);
      },
      [scrollGroupId],
    ),
  );
  const navigate = useCallback(
    (offset: number) => {
      if (navigateReferenceHistorySync(scrollGroupId, offset))
        setHistory(getReferenceHistorySync(scrollGroupId));
    },
    [scrollGroupId],
  );
  return { history, navigate };
}

/** The favorites alone, without the choice of dropdown. */
type FavoritesList = Omit<HistoryFavorites, 'menuLayout'>;

/** The props both history dropdowns take. */
type HistoryMenuProps = FavoritesList & {
  scrollGroupId: ScrollGroupId;
  /** The current place, which the menu saves as a favorite. */
  scrRef: SerializedVerseRef;
  /** Goes to a favorite. */
  onGoTo: (scrRef: SerializedVerseRef) => void;
  /** Disables moving, as while a design story holds the reference. */
  isDisabled: boolean;
  /** Why moving is disabled, shown at the top of the menu. */
  disabledReason?: string;
  /** The Back and Forward shortcuts as the window's system shows them. */
  shortcutLabels: { back: string; forward: string };
  className?: string;
};

/** The history icon button that opens either history dropdown, with its tooltip. */
function HistoryMenuTrigger({
  triggerRef,
  className,
}: {
  triggerRef: RefObject<HTMLButtonElement | null>;
  className?: string;
}) {
  return (
    <TooltipProvider delayDuration={TOOLTIP_DELAY_MS}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              ref={triggerRef}
              variant="outline"
              size="icon"
              className={cn('tw:h-8', className)}
              aria-label={TRIGGER_LABEL}
              data-testid="toolbar-history-split-button-menu"
            >
              <History aria-hidden />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>
          <p>{TRIGGER_LABEL}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** The Favorites section both history dropdowns end with: go to a favorite, or remove it. */
function FavoritesSection({
  favorites,
  onFavoritesChange,
  onGoTo,
  isDisabled,
}: FavoritesList & { onGoTo: (scrRef: SerializedVerseRef) => void; isDisabled: boolean }) {
  return (
    <>
      <DropdownMenuLabel className="tw:text-xs tw:font-normal tw:text-muted-foreground">
        Favorites
      </DropdownMenuLabel>
      {favorites.length === 0 && (
        <p className="tw:px-2 tw:py-1.5 tw:text-sm tw:text-muted-foreground">No favorites yet</p>
      )}
      {favorites.map((favorite) => (
        <div className="tw:flex tw:items-center" key={label(favorite)}>
          <DropdownMenuItem
            className="tw:min-w-0 tw:flex-1"
            disabled={isDisabled}
            data-history-favorite={label(favorite)}
            onSelect={() => onGoTo(favorite)}
          >
            <Star className="tw:fill-current tw:text-amber-600" aria-hidden />
            <span className="tw:truncate">{label(favorite)}</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="tw:justify-center tw:px-2 tw:text-muted-foreground"
            aria-label={`Remove ${label(favorite)} from favorites`}
            data-history-unfavorite={label(favorite)}
            onSelect={(event) => {
              event.preventDefault();
              onFavoritesChange(favorites.filter((other) => !isSamePlace(other, favorite)));
            }}
          >
            <X aria-hidden />
          </DropdownMenuItem>
        </div>
      ))}
    </>
  );
}

/**
 * Design idea: the history dropdown as one narrow column. Back and Forward side by side at the top;
 * under them the place one step back, the current place (highlighted, its star saving or removing
 * it as a favorite) and the place one step forward, each going there when chosen; then the
 * favorites. Moves the same scroll group history as {@link HistorySplitButtonMenu}.
 */
export function HistorySingleColumnMenu({
  scrollGroupId,
  scrRef,
  onGoTo,
  favorites,
  onFavoritesChange,
  isDisabled,
  disabledReason,
  shortcutLabels,
  className,
}: HistoryMenuProps) {
  const { history, navigate } = useReferenceHistory(scrollGroupId);
  const [isOpen, setIsOpen] = useState(false);
  // React refs start as null until the elements mount.
  // eslint-disable-next-line no-null/no-null
  const triggerRef = useRef<HTMLButtonElement>(null);
  const placement = useCenterUnderSplitButton(triggerRef, isOpen, 'start');
  const previous = history.back[0]?.scrRef;
  const next = history.forward[0]?.scrRef;
  const isFavorite = favorites.some((favorite) => isSamePlace(favorite, scrRef));
  const favoriteLabel = isFavorite
    ? `Remove ${label(scrRef)} from favorites`
    : `Add ${label(scrRef)} to favorites`;

  const stepButton = (direction: 'back' | 'forward') => {
    const isBack = direction === 'back';
    const shortcut = isBack ? shortcutLabels.back : shortcutLabels.forward;
    return (
      <DropdownMenuItem
        className="tw:justify-center tw:font-medium"
        disabled={isDisabled || !(isBack ? previous : next)}
        data-history-step={isBack ? -1 : 1}
        title={`${isBack ? 'Back' : 'Forward'} (${shortcut})`}
        // Stepping keeps the menu open, so several steps can be taken in a row.
        onSelect={(event) => {
          event.preventDefault();
          navigate(isBack ? -1 : 1);
        }}
      >
        {isBack && <ArrowLeft aria-hidden />}
        {isBack ? 'Back' : 'Forward'}
        {!isBack && <ArrowRight aria-hidden />}
      </DropdownMenuItem>
    );
  };

  const neighbour = (place: SerializedVerseRef | undefined, offset: -1 | 1) =>
    place ? (
      <DropdownMenuItem
        disabled={isDisabled}
        data-history-offset={offset}
        onSelect={() => navigate(offset)}
      >
        <span className="tw:truncate">{label(place)}</span>
      </DropdownMenuItem>
    ) : (
      <p className="tw:px-2 tw:py-1.5 tw:text-sm tw:text-muted-foreground">
        {offset < 0 ? 'Nothing behind you' : 'Nothing ahead'}
      </p>
    );

  return (
    <DropdownMenu
      // Non-modal, so a click outside the open menu both closes it and does what it was aimed at.
      modal={false}
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <HistoryMenuTrigger triggerRef={triggerRef} className={className} />
      <DropdownMenuContent
        ref={placement.contentRef}
        align={placement.align}
        alignOffset={placement.alignOffset}
        className="tw:w-60 tw:max-w-[calc(100vw-1rem)]"
        data-testid="toolbar-history-split-button-content"
        data-history-layout="single-column"
      >
        {isDisabled && disabledReason && (
          <DropdownMenuLabel className="tw:font-normal tw:text-muted-foreground">
            {disabledReason}
          </DropdownMenuLabel>
        )}
        <div className="tw:grid tw:grid-cols-2 tw:gap-1">
          {stepButton('back')}
          {stepButton('forward')}
        </div>
        <DropdownMenuSeparator />
        {neighbour(previous, -1)}
        <DropdownMenuItem
          className="tw:bg-primary/15 tw:font-medium tw:focus:bg-primary/25"
          aria-current="location"
          aria-label={favoriteLabel}
          title={favoriteLabel}
          data-history-favorite-toggle
          // Saving keeps the menu open, so the filled star shows the place is saved.
          onSelect={(event) => {
            event.preventDefault();
            onFavoritesChange(
              isFavorite
                ? favorites.filter((favorite) => !isSamePlace(favorite, scrRef))
                : [...favorites, scrRef],
            );
          }}
        >
          <span className="tw:min-w-0 tw:flex-1 tw:truncate">{label(scrRef)}</span>
          <Star
            className={cn(
              'tw:ms-auto',
              isFavorite ? 'tw:fill-current tw:text-amber-600' : 'tw:text-muted-foreground',
            )}
            aria-hidden
          />
        </DropdownMenuItem>
        {neighbour(next, 1)}
        <DropdownMenuSeparator />
        <FavoritesSection
          favorites={favorites}
          onFavoritesChange={onFavoritesChange}
          onGoTo={onGoTo}
          isDisabled={isDisabled}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function HistorySplitButtonMenu({
  scrollGroupId,
  scrRef,
  onGoTo,
  favorites,
  onFavoritesChange,
  isDisabled,
  disabledReason,
  shortcutLabels,
  className,
}: HistoryMenuProps) {
  const { history, navigate } = useReferenceHistory(scrollGroupId);
  const [isOpen, setIsOpen] = useState(false);
  // React refs start as null until the elements mount.
  // eslint-disable-next-line no-null/no-null
  const triggerRef = useRef<HTMLButtonElement>(null);
  const placement = useCenterUnderSplitButton(triggerRef, isOpen, 'start');
  // Which columns show every place rather than the first few. Each opening starts collapsed.
  const [expanded, setExpanded] = useState<{ back?: boolean; forward?: boolean }>({});

  const isFavorite = favorites.some((favorite) => isSamePlace(favorite, scrRef));
  const toggleFavorite = () =>
    onFavoritesChange(
      isFavorite
        ? favorites.filter((favorite) => !isSamePlace(favorite, scrRef))
        : [...favorites, scrRef],
    );

  const column = (direction: 'back' | 'forward') => {
    const isBack = direction === 'back';
    const entries = isBack ? history.back : history.forward;
    const places = entries.map((entry, index) => ({
      scrRef: entry.scrRef,
      offset: isBack ? -(index + 1) : index + 1,
    }));
    const shown = expanded[direction] ? places : places.slice(0, PLACES_PER_COLUMN);
    return (
      <div className="tw:min-w-0" data-history-column={direction}>
        <DropdownMenuItem
          className="tw:font-medium"
          disabled={isDisabled || places.length === 0}
          data-history-step={isBack ? -1 : 1}
          // Stepping keeps the menu open, so several steps can be taken in a row.
          onSelect={(event) => {
            event.preventDefault();
            navigate(isBack ? -1 : 1);
          }}
        >
          {isBack ? <ArrowLeft /> : <ArrowRight />}
          {isBack ? 'Back' : 'Forward'}
          <DropdownMenuShortcut>
            {isBack ? shortcutLabels.back : shortcutLabels.forward}
          </DropdownMenuShortcut>
        </DropdownMenuItem>
        {places.length === 0 && (
          <p className="tw:px-2 tw:py-1.5 tw:text-sm tw:text-muted-foreground">
            {isBack ? 'Nothing behind you' : 'Nothing ahead'}
          </p>
        )}
        {shown.map((place) => (
          <DropdownMenuItem
            key={place.offset}
            disabled={isDisabled}
            data-history-offset={place.offset}
            onSelect={() => navigate(place.offset)}
          >
            <span className="tw:truncate">{label(place.scrRef)}</span>
          </DropdownMenuItem>
        ))}
        {places.length > shown.length && (
          <DropdownMenuItem
            className="tw:text-muted-foreground"
            aria-label={`Show all ${places.length} places ${isBack ? 'behind' : 'ahead'}`}
            data-history-more={direction}
            onSelect={(event) => {
              event.preventDefault();
              setExpanded((previous) => ({ ...previous, [direction]: true }));
            }}
          >
            …
          </DropdownMenuItem>
        )}
      </div>
    );
  };

  return (
    <DropdownMenu
      // Non-modal, so a click outside the open menu (on the book/chapter half or any other button)
      // both closes the menu and does what it was aimed at, as the book/chapter popover allows.
      modal={false}
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (open) setExpanded({});
      }}
    >
      <HistoryMenuTrigger triggerRef={triggerRef} className={className} />
      <DropdownMenuContent
        ref={placement.contentRef}
        align={placement.align}
        alignOffset={placement.alignOffset}
        className="tw:w-[26rem] tw:max-w-[calc(100vw-1rem)]"
        data-testid="toolbar-history-split-button-content"
      >
        {isDisabled && disabledReason && (
          <DropdownMenuLabel className="tw:font-normal tw:text-muted-foreground">
            {disabledReason}
          </DropdownMenuLabel>
        )}
        <DropdownMenuItem
          aria-label={
            isFavorite
              ? `Remove ${label(scrRef)} from favorites`
              : `Add ${label(scrRef)} to favorites`
          }
          data-history-favorite-toggle
          // Saving keeps the menu open, so the filled star shows the place is saved.
          onSelect={(event) => {
            event.preventDefault();
            toggleFavorite();
          }}
        >
          <Star className={cn(isFavorite && 'tw:fill-current tw:text-amber-600')} aria-hidden />
          {label(scrRef)}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <div className="tw:grid tw:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] tw:gap-1">
          {column('back')}
          <div className="tw:my-1 tw:bg-border" aria-hidden />
          {column('forward')}
        </div>
        <DropdownMenuSeparator />
        <FavoritesSection
          favorites={favorites}
          onFavoritesChange={onFavoritesChange}
          onGoTo={onGoTo}
          isDisabled={isDisabled}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
