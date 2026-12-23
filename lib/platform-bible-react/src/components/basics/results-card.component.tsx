import { cn } from '@/utils/shadcn-ui/utils';
import { MoreVertical } from 'lucide-react';
import React, { ReactNode, useState } from 'react';
import { Button } from '../shadcn-ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '../shadcn-ui/dropdown-menu';

/** Props interface for the ResultsCard base component */
export interface ResultsCardProps {
  /** Unique key for the card */
  cardKey: string;
  /** Whether this card is currently selected/focused */
  isSelected: boolean;
  /** Callback function called when the card is clicked */
  onSelect: () => void;
  /** Whether the content of this card are in a denied state */
  isDenied?: boolean;
  /** Whether the card should be hidden */
  isHidden?: boolean;
  /** Additional CSS classes to apply to the card */
  className?: string;
  /** Main content to display on the card */
  children: ReactNode;
  /** Additional buttons to show to the end of the card when selected, before the dropdown menu */
  selectedButtons?: ReactNode;
  /** Additional buttons to show when the card is hovered but not selected */
  hoverButtons?: ReactNode;
  /** Content to show in the dropdown menu when selected */
  dropdownContent?: ReactNode;
  /** Whether to show the dropdown menu button on hover even when not selected. Defaults to false */
  showDropdownOnHover?: boolean;
  /** Additional content to show below the main content */
  additionalContent?: ReactNode;
  /** Color to use for the card's accent border */
  accentColor?: string;
}

/**
 * ResultsCard is a base component for displaying scripture-related results in a card format, even
 * though it is not based on the Card component. It provides common functionality like selection
 * state, dropdown menus, and expandable content.
 */
export function ResultsCard({
  cardKey,
  isSelected,
  onSelect,
  isDenied,
  isHidden = false,
  className,
  children,
  selectedButtons,
  hoverButtons,
  dropdownContent,
  additionalContent,
  accentColor,
  showDropdownOnHover = false,
}: ResultsCardProps) {
  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      // Only handle keyboard activation on the card itself, not on focusable children
      // (e.g. buttons inside the card). Child elements handle their own keyboard events.
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      onSelect();
    }
  };

  // Only mount the DropdownMenu (and its portal) once the card has been hovered or selected.
  // This prevents dozens of DropdownMenuContent portals from mounting and crashing on teardown
  // when the webview is closed while many results are visible.
  // NOTE: this is a workaround that avoids mounting the portals, not a fix for the underlying
  // portal-teardown crash in the dropdown/portal layer; if that root cause is fixed this deferral
  // can be removed.
  const [hasBeenHovered, setHasBeenHovered] = useState(false);

  return (
    <div
      hidden={isHidden}
      key={cardKey}
      onClick={(event) => {
        // The dropdown menu renders in a portal outside this card, but React still bubbles its
        // clicks here through the component tree (Radix also turns Enter/Space on a menu item into
        // a click). Choosing a menu item must not select the card.
        if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
        onSelect();
      }}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setHasBeenHovered(true)}
      // Also reveal on focus so keyboard-only users tabbing to an unselected card can reach the
      // "More options" dropdown, which otherwise mounts only on hover or selection.
      onFocus={() => setHasBeenHovered(true)}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      className={cn(
        'tw:group tw:relative tw:min-w-36 tw:rounded-xl tw:border tw:shadow-none tw:hover:bg-muted/50',
        { 'tw:opacity-50 tw:hover:opacity-100': isDenied && !isSelected },
        { 'tw:bg-accent': isSelected },
        { 'tw:bg-transparent': !isSelected },
        className,
      )}
    >
      <div className="tw:flex tw:flex-col tw:gap-2 tw:p-4">
        <div className="tw:flex tw:justify-between tw:overflow-hidden">
          <div className="tw:min-w-0 tw:flex-1">{children}</div>
          {isSelected && selectedButtons}
          {!isSelected && hoverButtons && (
            <div className="tw:invisible tw:group-hover:visible">{hoverButtons}</div>
          )}
          {dropdownContent && (isSelected || (showDropdownOnHover && hasBeenHovered)) && (
            <div
              className={cn(
                !isSelected && showDropdownOnHover && 'tw:invisible tw:group-hover:visible',
              )}
            >
              <DropdownMenu>
                <DropdownMenuTrigger className={cn(accentColor && 'tw:me-1')} asChild>
                  <Button
                    className="tw:m-1 tw:h-6 tw:w-6"
                    variant="ghost"
                    size="icon"
                    // Stop click/focus from bubbling to the card wrapper: onClick would call
                    // onSelect, and focus would reach the enclosing card/consumer wrapper (e.g.
                    // SearchResult's onFocus, which selects and previews the result) — neither should
                    // fire just because the user reached for this card's dropdown menu button.
                    onClick={(e) => e.stopPropagation()}
                    onFocus={(e) => e.stopPropagation()}
                  >
                    <MoreVertical />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">{dropdownContent}</DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
        {additionalContent && (
          <div className="tw:w-fit tw:min-w-0 tw:max-w-full tw:overflow-hidden">
            {additionalContent}
          </div>
        )}
      </div>
      {accentColor && (
        <div
          className={`tw:absolute tw:right-0 tw:top-0 tw:h-full tw:w-2 tw:rounded-r-xl ${accentColor}`}
        />
      )}
    </div>
  );
}

export default ResultsCard;
