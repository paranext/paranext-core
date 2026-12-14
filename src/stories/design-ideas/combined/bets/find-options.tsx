/**
 * The Find bet's filter and scope popovers, laid out like the real Find web view's
 * (`extensions/src/platform-scripture/src/find/find-filters.component.tsx` and the scope row of
 * `find.component.tsx`). Options this sample cannot honour (it has text for Genesis 1 only) show
 * disabled with the reason.
 */
import {
  Button,
  Checkbox,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  RadioGroup,
  RadioGroupItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { ChevronDown, Info, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { COMBINED_BOOK_NAME, COMBINED_CHAPTER } from '../combined-text.data';
import type { FindSearchOptions, WordRestriction } from './find-search';

const STRINGS = {
  toggleFilters: 'Toggle filters',
  filtersPanel: 'Search filters',
  matchContentIn: 'Match content in',
  allText: 'Any text',
  allTextTooltip: 'Including introductions, titles, headings, footnotes, cross references, etc.',
  verseTextOnly: 'Verse text only',
  restrictions: 'Match boundaries',
  restrictionNone: 'Anywhere',
  restrictionWholeWord: 'Whole word',
  restrictionStartOfWord: 'Start of word',
  restrictionEndOfWord: 'End of word',
  capitalization: 'Capitalization',
  matchCase: 'Match case',
  flexibility: 'Match flexibility',
  ignoreWhitespaceDifferences: 'Ignore whitespace differences',
  ignoreWhitespaceDifferencesTooltip:
    'Match any run of spaces in the text where the search has spaces. This also treats ' +
    'invisible characters (such as no-break space or zero-width space) as ordinary spaces, so ' +
    'turn it off to search for a specific invisible character.',
  ignoreDiacritics: 'Ignore diacritics',
  noDiacritics: 'This sample’s text has no diacritics',
  pattern: 'Pattern',
  allowRegex: 'Allow regex',
  showing: 'Showing',
  scope: 'Scope',
  currentChapter: 'Current chapter',
  currentBook: 'Current book',
  chooseBooks: 'Choose books',
  onlyGenesis1: `Only ${COMBINED_BOOK_NAME} ${COMBINED_CHAPTER} has text in this sample`,
};

/** What text the search looks in, as the real Find's "Match content in". */
export type SearchTextType = 'all' | 'verseOnly';

/** The real Find's scopes (`FIND_AVAILABLE_SCOPES`). */
export type FindScope = 'chapter' | 'book' | 'selectedBooks';

/** The scope as the "Showing" trigger summarizes it. */
export function scopeLabel(scope: FindScope): string {
  if (scope === 'chapter') return `${COMBINED_BOOK_NAME} ${COMBINED_CHAPTER}`;
  return COMBINED_BOOK_NAME;
}

function InfoTip({ text }: { text: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Info aria-hidden className="tw:size-3.5 tw:cursor-help tw:text-muted-foreground" />
        </TooltipTrigger>
        <TooltipContent>
          <p className="tw:max-w-xs">{text}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function Group({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="tw:mb-3 tw:last:mb-0">
      <legend className="tw:px-2 tw:py-1.5 tw:text-sm tw:font-semibold">{legend}</legend>
      {children}
    </fieldset>
  );
}

/**
 * One radio or checkbox row. A disabled row shows why beneath its label, as the real
 * `ScopeSelector` does, and carries it as a `title` on a wrapper because a disabled control gets no
 * pointer events.
 */
function OptionRow({
  id,
  label,
  control,
  disabledReason,
  info,
}: {
  id: string;
  label: string;
  control: ReactNode;
  disabledReason?: string;
  info?: string;
}) {
  return (
    <span title={disabledReason} className="tw:flex tw:min-h-9 tw:items-center tw:gap-2">
      {control}
      <span className="tw:flex tw:flex-col">
        <Label
          htmlFor={id}
          className={`tw:text-sm tw:font-normal ${disabledReason ? 'tw:text-muted-foreground' : 'tw:cursor-pointer'}`}
        >
          {label}
        </Label>
        {disabledReason && (
          <span className="tw:text-xs tw:text-muted-foreground">{disabledReason}</span>
        )}
      </span>
      {info && <InfoTip text={info} />}
    </span>
  );
}

const WORD_RESTRICTIONS: readonly (readonly [WordRestriction, string])[] = [
  ['none', STRINGS.restrictionNone],
  ['wholeWord', STRINGS.restrictionWholeWord],
  ['startOfWord', STRINGS.restrictionStartOfWord],
  ['endOfWord', STRINGS.restrictionEndOfWord],
];

function isWordRestriction(value: string): value is WordRestriction {
  return WORD_RESTRICTIONS.some(([restriction]) => restriction === value);
}

/** The real Find's filters button and popover: five groups of options. */
export function FindFiltersPopover({
  options,
  onOptionsChange,
  searchTextType,
  onSearchTextTypeChange,
}: {
  options: FindSearchOptions;
  onOptionsChange: (options: FindSearchOptions) => void;
  searchTextType: SearchTextType;
  onSearchTextTypeChange: (value: SearchTextType) => void;
}) {
  const areFiltersActive =
    options.shouldMatchCase ||
    options.wordRestriction !== 'none' ||
    searchTextType !== 'all' ||
    options.isRegexAllowed ||
    options.ignoreWhitespaceDifferences;
  const set = (change: Partial<FindSearchOptions>) => onOptionsChange({ ...options, ...change });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={STRINGS.toggleFilters}
          title={STRINGS.toggleFilters}
          className={`tw:size-8 tw:shrink-0 ${areFiltersActive ? 'tw:bg-muted' : ''}`}
        >
          <SlidersHorizontal className="tw:size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={8}
        aria-label={STRINGS.filtersPanel}
        className="tw:max-h-(--radix-popover-content-available-height) tw:w-72 tw:gap-0 tw:overflow-x-hidden tw:overflow-y-auto tw:p-3"
      >
        <Group legend={STRINGS.matchContentIn}>
          <RadioGroup
            value={searchTextType}
            onValueChange={(value) =>
              onSearchTextTypeChange(value === 'verseOnly' ? 'verseOnly' : 'all')
            }
            className="tw:gap-1"
          >
            <OptionRow
              id="combined-find-text-all"
              label={STRINGS.allText}
              info={STRINGS.allTextTooltip}
              control={<RadioGroupItem value="all" id="combined-find-text-all" />}
            />
            <OptionRow
              id="combined-find-text-verse"
              label={STRINGS.verseTextOnly}
              control={<RadioGroupItem value="verseOnly" id="combined-find-text-verse" />}
            />
          </RadioGroup>
        </Group>

        <Group legend={STRINGS.restrictions}>
          <RadioGroup
            value={options.wordRestriction}
            onValueChange={(value) => {
              if (isWordRestriction(value)) set({ wordRestriction: value });
            }}
            className="tw:gap-1"
          >
            {WORD_RESTRICTIONS.map(([value, label]) => (
              <OptionRow
                key={value}
                id={`combined-find-boundary-${value}`}
                label={label}
                control={<RadioGroupItem value={value} id={`combined-find-boundary-${value}`} />}
              />
            ))}
          </RadioGroup>
        </Group>

        <Group legend={STRINGS.capitalization}>
          <OptionRow
            id="combined-find-match-case"
            label={STRINGS.matchCase}
            control={
              <Checkbox
                id="combined-find-match-case"
                checked={options.shouldMatchCase}
                onCheckedChange={(checked) => set({ shouldMatchCase: checked === true })}
              />
            }
          />
        </Group>

        <Group legend={STRINGS.flexibility}>
          <OptionRow
            id="combined-find-ignore-whitespace"
            label={STRINGS.ignoreWhitespaceDifferences}
            info={STRINGS.ignoreWhitespaceDifferencesTooltip}
            control={
              <Checkbox
                id="combined-find-ignore-whitespace"
                checked={options.ignoreWhitespaceDifferences}
                onCheckedChange={(checked) =>
                  set({ ignoreWhitespaceDifferences: checked === true })
                }
              />
            }
          />
          <OptionRow
            id="combined-find-ignore-diacritics"
            label={STRINGS.ignoreDiacritics}
            disabledReason={STRINGS.noDiacritics}
            control={<Checkbox id="combined-find-ignore-diacritics" checked={false} disabled />}
          />
        </Group>

        <Group legend={STRINGS.pattern}>
          <OptionRow
            id="combined-find-allow-regex"
            label={STRINGS.allowRegex}
            control={
              <Checkbox
                id="combined-find-allow-regex"
                checked={options.isRegexAllowed}
                onCheckedChange={(checked) => set({ isRegexAllowed: checked === true })}
              />
            }
          />
        </Group>
      </PopoverContent>
    </Popover>
  );
}

const SCOPES: readonly (readonly [FindScope, string, string | undefined])[] = [
  ['chapter', STRINGS.currentChapter, undefined],
  ['book', STRINGS.currentBook, undefined],
  ['selectedBooks', STRINGS.chooseBooks, STRINGS.onlyGenesis1],
];

/** The real Find's "Showing [scope ▾]" trigger and its scope popover. */
export function FindScopePopover({
  scope,
  onScopeChange,
}: {
  scope: FindScope;
  onScopeChange: (scope: FindScope) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="tw:h-auto tw:min-w-0 tw:shrink tw:gap-1 tw:overflow-hidden tw:px-2 tw:py-1 tw:font-normal"
        >
          <span className="tw:shrink-0 tw:text-sm tw:text-muted-foreground">{STRINGS.showing}</span>
          <span className="tw:min-w-0 tw:flex-1 tw:truncate tw:text-sm tw:font-medium">
            {scopeLabel(scope)}
          </span>
          <ChevronDown className="tw:size-3 tw:shrink-0 tw:text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={8} className="tw:w-auto tw:p-3">
        <Group legend={STRINGS.scope}>
          <RadioGroup
            value={scope}
            onValueChange={(value) => {
              const next = SCOPES.find(([option]) => option === value);
              if (next) onScopeChange(next[0]);
            }}
            className="tw:gap-1"
          >
            {SCOPES.map(([value, label, disabledReason]) => (
              <OptionRow
                key={value}
                id={`combined-find-scope-${value}`}
                label={label}
                disabledReason={disabledReason}
                control={
                  <RadioGroupItem
                    value={value}
                    id={`combined-find-scope-${value}`}
                    disabled={!!disabledReason}
                  />
                }
              />
            ))}
          </RadioGroup>
        </Group>
      </PopoverContent>
    </Popover>
  );
}
