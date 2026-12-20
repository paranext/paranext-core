import {
  Badge,
  cn,
  ContentZoomRoot,
  DropdownMenuItem,
  ResultsCard,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { Check, Settings, X } from 'lucide-react';
import { useMemo } from 'react';
import { CheckRunResult } from 'platform-scripture';
import { formatScrRef, LanguageStrings } from 'platform-bible-utils';
import { getUnicodeValue } from '../inventories/inventory-utils';

/** Whitespace, invisible characters and control characters, which show as nothing on a card */
const INVISIBLE_ITEM_REGEX = /^[\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}]+$/u;

/**
 * A check result's item as a card shows it. An item made only of whitespace or invisible characters
 * shows as its code points (`U+2009`), as the check's description does, so the card doesn't show a
 * blank. Any other item shows as it is.
 */
function getItemDisplayText(itemText: string): string {
  if (!INVISIBLE_ITEM_REGEX.test(itemText)) return itemText;
  return [...itemText].map((char) => `U+${getUnicodeValue(char)}`).join(' ');
}

/**
 * Object containing all keys used for localization in this component. Pass these keys into the
 * Platform's localization hook and pass the resulting localized strings into the `localizedStrings`
 * prop.
 */
export const CHECK_CARD_STRING_KEYS = Object.freeze([
  '%webView_checksSidePanel_fixedBadge_title%',
  '%webView_checksSidePanel_deniedBadge_title%',
  '%webView_checksSidePanel_checkingBadge_title%',
  '%webView_checksSidePanel_checkRequiresSetup%',
  '%webView_checksSidePanel_checkRequiresSetup_tooltip%',
  '%webView_checksSidePanel_focusedCheckDropdown_allowItem%',
  '%webView_checksSidePanel_focusedCheckDropdown_denyItem%',
  '%webView_checksSidePanel_focusedCheckDropdown_settingsItem%',
] as const);

/** Enum representing the possible states of a check */
export enum CheckStates {
  /** Text does not match inventory/setting rules */
  DefaultFailed = 'DefaultFailed',
  /** Relevant text range or checking criteria have changed */
  Checking = 'Checking',
  /** Text now matches inventory/setting rules */
  Fixed = 'Fixed',
  /** Check has been denied/ignored by the user */
  Denied = 'Denied',
}

/** Props for CheckStateBadge component */
type CheckStateBadgeProps = {
  /** The check state to display */
  state: CheckStates.Fixed | CheckStates.Denied | CheckStates.Checking;
  /** Localized strings; resolve via `CHECK_CARD_STRING_KEYS`. */
  localizedStrings: LanguageStrings;
};

/** Generic badge component for displaying check states */
function CheckStateBadge({ state, localizedStrings }: CheckStateBadgeProps) {
  const localizationKeys = useMemo(
    () => ({
      [CheckStates.Fixed]: '%webView_checksSidePanel_fixedBadge_title%' as const,
      [CheckStates.Denied]: '%webView_checksSidePanel_deniedBadge_title%' as const,
      [CheckStates.Checking]: '%webView_checksSidePanel_checkingBadge_title%' as const,
    }),
    [],
  );

  const isOutlineVariant = state === CheckStates.Fixed || state === CheckStates.Denied;

  return (
    <Badge variant={isOutlineVariant ? 'outline' : undefined} className="tw:rounded-md">
      <span
        className={`tw:text-xs tw:font-medium ${isOutlineVariant ? 'tw:text-muted-foreground' : ''}`}
      >
        {localizedStrings[localizationKeys[state]]}
      </span>
    </Badge>
  );
}

/** Props for the CheckCard component */
export type CheckCardProps = {
  /** Localized strings; resolve via `CHECK_CARD_STRING_KEYS`. */
  localizedStrings: LanguageStrings;
  /** Object containing the check result details */
  checkResult: CheckRunResult;
  /** Unique identifier of the check */
  checkId: string;
  /** Indicates if the check is currently selected in the list */
  isSelected: boolean;
  /** The current state of the check. */
  checkState: CheckStates;
  /** Callback function triggered when the check is selected */
  handleSelectCheck: (checkTitle: string) => void;
  /** Callback for denying a check */
  handleAllowCheck: (result: CheckRunResult) => Promise<boolean>;
  /** Callback function triggered when the check is denied */
  handleDenyCheck: (result: CheckRunResult) => Promise<boolean>;
  /** A brief description of the check result. Optional. */
  checkCardDescription?: string;
  /** Callback function triggered to open the configure checks webview */
  handleOpenSettingsAndInventories: () => void;
  /** Whether or not to show the relevant badge */
  showBadge?: boolean;
  /** Description or LocalizeKey of the description of the check to display in UI */
  checkName: string;
  /** Whether the check is fully set up or not */
  isCheckSetup?: boolean;
  /** Additional class names for custom styling */
  className?: string;
};

/**
 * The CheckCard component displays a singe check with options to select, deny, or view settings.
 * The card styling changes based on the current check and selection status.
 */
export function CheckCard({
  localizedStrings,
  checkResult,
  checkId,
  isSelected,
  checkState,
  handleSelectCheck,
  handleAllowCheck,
  handleDenyCheck,
  checkCardDescription,
  handleOpenSettingsAndInventories,
  showBadge = false,
  checkName,
  isCheckSetup = true,
  className,
}: CheckCardProps) {
  const isFixedOrDenied = useMemo(
    () => checkState === CheckStates.Fixed || checkState === CheckStates.Denied,
    [checkState],
  );

  const dropdownContent = (
    <>
      <DropdownMenuItem
        className="tw:flex tw:flex-row"
        onClick={(event) => {
          event.stopPropagation();
          if (checkResult.isDenied) handleAllowCheck(checkResult);
          else handleDenyCheck(checkResult);
        }}
      >
        {checkResult.isDenied ? (
          <Check className="tw:mr-2 tw:h-4 tw:w-4" />
        ) : (
          <X className="tw:mr-2 tw:h-4 tw:w-4" />
        )}
        <span>
          {
            localizedStrings[
              checkResult.isDenied
                ? '%webView_checksSidePanel_focusedCheckDropdown_allowItem%'
                : '%webView_checksSidePanel_focusedCheckDropdown_denyItem%'
            ]
          }
        </span>
      </DropdownMenuItem>
      <DropdownMenuItem
        /**
         * This menu item is hidden until https://paratextstudio.atlassian.net/browse/PT-3309 gets
         * implemented
         */
        className="tw:hidden"
        onClick={(event) => {
          event.stopPropagation();
          handleOpenSettingsAndInventories();
        }}
      >
        <Settings className="tw:mr-2 tw:h-4 tw:w-4" />
        <span>
          {localizedStrings['%webView_checksSidePanel_focusedCheckDropdown_settingsItem%']}
        </span>
      </DropdownMenuItem>
    </>
  );

  const additionalSelectedContent = useMemo(
    () => (
      // Secondary, so the check's name does not look like the primary "Checking" status badge
      <Badge
        variant="secondary"
        className="tw:block tw:min-w-0 tw:max-w-full tw:truncate tw:rounded-md"
      >
        {checkName}
      </Badge>
    ),
    [checkName],
  );

  const itemDisplayText = getItemDisplayText(checkResult.itemText);

  const cardContent = (
    <div className={cn('tw:flex tw:flex-col tw:gap-2', className)}>
      <div className="tw:flex tw:items-center tw:gap-2 tw:overflow-hidden">
        <span className="tw:shrink-0 tw:text-nowrap tw:text-xs tw:font-medium">
          {formatScrRef(checkResult.verseRef)}{' '}
          {/* Only the checked project text zooms; the reference beside it keeps interface size. */}
          {itemDisplayText === checkResult.itemText ? (
            <ContentZoomRoot as="span" className="scripture-font">
              {checkResult.itemText}
            </ContentZoomRoot>
          ) : (
            itemDisplayText
          )}
        </span>
        {showBadge &&
          (checkState === CheckStates.Fixed ||
            checkState === CheckStates.Denied ||
            checkState === CheckStates.Checking) && (
            <CheckStateBadge state={checkState} localizedStrings={localizedStrings} />
          )}
        {!isCheckSetup && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  key={`${checkId}-requires-setup-badge`}
                  className="tw:block tw:min-w-0 tw:max-w-full tw:truncate tw:rounded-md"
                  variant="secondary"
                >
                  {localizedStrings['%webView_checksSidePanel_checkRequiresSetup%']}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <p className="tw:font-light">
                  {localizedStrings['%webView_checksSidePanel_checkRequiresSetup_tooltip%']}
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      <span className="tw:font-regular tw:overflow-hidden tw:text-ellipsis tw:text-xs tw:text-muted-foreground">
        {checkCardDescription}
      </span>
    </div>
  );

  return (
    <ResultsCard
      cardKey={checkId}
      isSelected={isSelected}
      onSelect={() => handleSelectCheck(checkId)}
      isDenied={isFixedOrDenied}
      dropdownContent={dropdownContent}
      additionalContent={additionalSelectedContent}
    >
      {cardContent}
    </ResultsCard>
  );
}

export default CheckCard;
