/**
 * The Find tab's view options (⋮): how the Replace preview shows each result's change, with the
 * real Find's preview options (`extensions/src/platform-scripture/src/find/
 * replace-preview-options.component.tsx`): Layout and Show invisible characters, the real one's
 * Monospace folded into Show invisible characters (the text is monospace while they show). Its
 * colour schemes and highlight shapes are the window's "Display changes as". Every option is the
 * window's shared diff view options (`combined-diff-style.tsx`), so Comments and Version history
 * follow them too.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { AlignLeft, ArrowRight, EllipsisVertical, SquareSplitVertical } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import {
  DIFF_STYLE_STRINGS,
  type DiffLayout,
  DiffStyleRadioGroup,
  DiffTextOptionItems,
  setDiffViewOptions,
  useDiffViewOptions,
} from '../combined-diff-style';
import { TOGGLE_SELECTION_CLASS_NAME } from '../combined-selection';

const STRINGS = {
  viewOptions: 'View options',
  layout: 'Layout',
  layoutArrow: 'Arrow',
  layoutInline: 'Inline',
  layoutBlock: 'Block',
};

const LAYOUTS: readonly { id: DiffLayout; label: string; icon: typeof ArrowRight }[] = [
  { id: 'arrow', label: STRINGS.layoutArrow, icon: ArrowRight },
  { id: 'inline', label: STRINGS.layoutInline, icon: AlignLeft },
  { id: 'block', label: STRINGS.layoutBlock, icon: SquareSplitVertical },
];

/** Keeps arrow keys in the layout toggle rather than letting the menu move its highlight. */
function keepKeysInGroup(event: KeyboardEvent) {
  if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation();
}

export function FindViewOptionsMenu() {
  const { layout } = useDiffViewOptions();
  return (
    <DropdownMenu>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="tw:size-8 tw:shrink-0"
                aria-label={STRINGS.viewOptions}
              >
                <EllipsisVertical />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>{STRINGS.viewOptions}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <DropdownMenuContent align="end" collisionPadding={8}>
        <DropdownMenuLabel>{STRINGS.layout}</DropdownMenuLabel>
        {/* A control, not a menu item: choosing a layout leaves the menu open. */}
        <div className="tw:px-2 tw:py-1">
          <ToggleGroup
            onKeyDown={keepKeysInGroup}
            type="single"
            size="sm"
            variant="outline"
            aria-label={STRINGS.layout}
            className="tw:w-full"
            value={layout}
            onValueChange={(value) => {
              const next = LAYOUTS.find((option) => option.id === value);
              if (next) setDiffViewOptions({ layout: next.id });
            }}
          >
            {LAYOUTS.map(({ id, label, icon: Icon }) => (
              <ToggleGroupItem
                key={id}
                value={id}
                className={`tw:h-auto tw:flex-1 tw:flex-col tw:gap-1 tw:py-2 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
              >
                <Icon className="tw:size-4" />
                <span className="tw:text-xs">{label}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <DropdownMenuSeparator />
        <DiffTextOptionItems />
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{DIFF_STYLE_STRINGS.displayChangesAs}</DropdownMenuLabel>
        <DiffStyleRadioGroup />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
