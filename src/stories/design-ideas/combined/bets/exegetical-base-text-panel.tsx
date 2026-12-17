/**
 * The left column's Base text: a literal translation, picked with a ghost dropdown in the panel's
 * top row like Model text's, shown as Genesis 1:1–5 of sample data.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { COMBINED_BOOK_NAME, COMBINED_CHAPTER } from '../combined-text.data';
import { BASE_TEXTS, LABEL_TIPS } from './exegetical-base-text.data';

const STRINGS = {
  baseText: 'Base text',
  changeBaseText: (name: string) => `${name} – change Base text`,
  base: 'Base',
  model: 'Model',
  sampleNote: 'Sample data: Genesis 1:1–5',
};

/**
 * The Base or Model pill beside a text's name. Its tooltip, to the right, says what the label
 * means, in the words of the model text panel's empty state.
 */
export function TextLabel({ kind }: { kind: 'base' | 'model' }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            // Focusable, so the tooltip also opens from the keyboard.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            className="tw:shrink-0 tw:cursor-default tw:rounded-full tw:border tw:px-2 tw:text-[11px] tw:leading-[1.4] tw:font-semibold tw:tracking-[.02em] tw:whitespace-nowrap tw:text-muted-foreground"
          >
            {kind === 'base' ? STRINGS.base : STRINGS.model}
          </span>
        </TooltipTrigger>
        <TooltipContent side="right" className="tw:max-w-72">
          {LABEL_TIPS[kind]}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

type BaseTextPanelProps = {
  textId: string;
  onTextIdChange: (textId: string) => void;
  isLabelShown: boolean;
  /** Controls at the end of the top row: the layout switch, the column's ⋮ menu. */
  rowEnd?: ReactNode;
};

export function BaseTextPanel({
  textId,
  onTextIdChange,
  isLabelShown,
  rowEnd,
}: BaseTextPanelProps) {
  const text = BASE_TEXTS.find((candidate) => candidate.id === textId) ?? BASE_TEXTS[0];
  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
      <div className="tw:flex tw:h-[42px] tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:px-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="tw:min-w-0 tw:gap-1 tw:px-2.5"
              aria-label={STRINGS.changeBaseText(text.name)}
            >
              <span className="tw:truncate">
                {text.name} - {text.fullName}
              </span>
              <ChevronDown className="tw:size-4 tw:shrink-0" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>{STRINGS.baseText}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={text.id} onValueChange={onTextIdChange}>
              {BASE_TEXTS.map((candidate) => (
                <DropdownMenuRadioItem key={candidate.id} value={candidate.id}>
                  {candidate.name} - {candidate.fullName}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        {isLabelShown && <TextLabel kind="base" />}
        {rowEnd && <div className="tw:ms-auto tw:flex tw:shrink-0 tw:items-center">{rowEnd}</div>}
      </div>
      <div className="tw:flex-1 tw:overflow-auto">
        <div
          lang={text.lang}
          className="tw:mx-auto tw:max-w-[42rem] tw:px-6 tw:py-4 tw:font-serif tw:text-base tw:leading-7"
        >
          <h3 className="tw:mb-2 tw:text-center tw:text-lg tw:font-semibold">
            {COMBINED_BOOK_NAME}
          </h3>
          <p>
            <span className="tw:me-1 tw:align-top tw:text-2xl tw:font-bold">
              {COMBINED_CHAPTER}
            </span>
            {text.verses.map((verse, index) => (
              <span key={verse}>
                {index > 0 && (
                  <sup className="tw:me-0.5 tw:text-xs tw:text-muted-foreground">{index + 1}</sup>
                )}
                {verse}{' '}
              </span>
            ))}
          </p>
          <p className="tw:mt-3 tw:font-sans tw:text-xs tw:text-muted-foreground">
            {STRINGS.sampleNote}
          </p>
        </div>
      </div>
    </div>
  );
}
