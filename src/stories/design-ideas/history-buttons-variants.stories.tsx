/*
 * Design-ideas story: variants of the title bar's back and forward reference buttons, side by side
 * for comparison. Each row is the Simple-mode title bar from the unified design with one variant
 * in place of the buttons and the book/chapter/verse control, over the editor's own toolbar, where
 * Undo and Redo sit — so the history arrows can be judged next to the arrows they could be mistaken
 * for.
 *
 * Every row keeps its own history: going back or forward, or picking a reference, works in each
 * row on its own. The history lists start the same in every row.
 */

import type { Meta, StoryObj } from '@storybook/react-webpack5';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  CornerUpLeft,
  CornerUpRight,
  History,
} from 'lucide-react';
import {
  BOOK_CHAPTER_CONTROL_STRING_KEYS,
  BookChapterControl,
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  ToolbarCompoundLabel,
} from 'platform-bible-react';
import { formatScrRef } from 'platform-bible-utils';
import { type ReactNode, useState } from 'react';
import { useLocalizedStrings } from '@renderer/hooks/papi-hooks';
import { CurrentAppToolbar } from '../platform/current-app-shell';
import { SimpleEditorToolbar } from './simple-editor-toolbar.component';

const STRINGS = {
  back: 'Back',
  forward: 'Forward',
  backTo: 'Back to {reference}',
  forwardTo: 'Forward to {reference}',
  history: 'Recent references',
  backList: 'Back',
  forwardList: 'Forward',
  current: 'Current',
  nothingBack: 'Nothing to go back to',
  nothingForward: 'Nothing to go forward to',
  lineOne:
    'In the beginning God created the heavens and the earth. The earth was without form and void, and darkness was over the face of the deep.',
};

// #region history

/** A reference history: older references first in `back`, the next one first in `forward`. */
type HistoryState = {
  back: SerializedVerseRef[];
  current: SerializedVerseRef;
  forward: SerializedVerseRef[];
};

const INITIAL_HISTORY: HistoryState = {
  back: [
    { book: 'GEN', chapterNum: 1, verseNum: 1 },
    { book: 'EXO', chapterNum: 3, verseNum: 14 },
    { book: 'PSA', chapterNum: 23, verseNum: 1 },
  ],
  current: { book: 'JHN', chapterNum: 3, verseNum: 16 },
  forward: [{ book: 'ROM', chapterNum: 8, verseNum: 28 }],
};

const label = (scrRef: SerializedVerseRef) => formatScrRef(scrRef, 'English');

/** A row's own history: back, forward, jumps of several steps, and picking a new reference. */
function useHistory() {
  const [history, setHistory] = useState(INITIAL_HISTORY);
  /** Moves `offset` steps: negative goes back, positive goes forward. */
  const go = (offset: number) =>
    setHistory(({ back, current, forward }) => {
      const all = [...back, current, ...forward];
      const index = back.length + offset;
      if (offset === 0 || index < 0 || index >= all.length) return { back, current, forward };
      return { back: all.slice(0, index), current: all[index], forward: all.slice(index + 1) };
    });
  const pick = (scrRef: SerializedVerseRef) =>
    setHistory(({ back, current }) => ({ back: [...back, current], current: scrRef, forward: [] }));
  return { ...history, go, pick };
}

type ReferenceHistory = ReturnType<typeof useHistory>;

// #endregion

// #region pieces

/** A Lucide-style bookmark with an arrow inside it, pointing back (`left`) or forward. */
function BookmarkArrow({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
      <path d={direction === 'left' ? 'M15 10H9m3-3-3 3 3 3' : 'M9 10h6m-3-3 3 3-3 3'} />
    </svg>
  );
}

function WithTooltip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}

/** A back or forward button: goes one step, and its tooltip names where to. */
function StepButton({
  history,
  direction,
  icon,
  variant = 'ghost',
  className,
}: {
  history: ReferenceHistory;
  direction: 'back' | 'forward';
  icon: ReactNode;
  variant?: 'ghost' | 'outline';
  className?: string;
}) {
  const target = direction === 'back' ? history.back.at(-1) : history.forward.at(0);
  let tooltip = direction === 'back' ? STRINGS.nothingBack : STRINGS.nothingForward;
  if (target)
    tooltip = (direction === 'back' ? STRINGS.backTo : STRINGS.forwardTo).replace(
      '{reference}',
      label(target),
    );
  return (
    <WithTooltip text={tooltip}>
      {/* A disabled button gets no pointer events, so the tooltip hangs on a wrapper. */}
      <span className="tw:inline-flex">
        <Button
          variant={variant}
          size="icon"
          className={cn('tw:h-8 tw:w-8', className)}
          aria-label={direction === 'back' ? STRINGS.back : STRINGS.forward}
          disabled={!target}
          onClick={() => history.go(direction === 'back' ? -1 : 1)}
        >
          {icon}
        </Button>
      </span>
    </WithTooltip>
  );
}

/** The menu of where back or forward (or both) lead, each item jumping straight there. */
function HistoryMenuItems({
  history,
  only,
}: {
  history: ReferenceHistory;
  only?: 'back' | 'forward';
}) {
  const backItems = [...history.back].reverse();
  return (
    <>
      {only !== 'back' && history.forward.length > 0 && (
        <>
          <DropdownMenuLabel>{STRINGS.forwardList}</DropdownMenuLabel>
          {[...history.forward].reverse().map((scrRef) => {
            const offset = history.forward.indexOf(scrRef) + 1;
            return (
              <DropdownMenuItem key={`f${offset}`} onSelect={() => history.go(offset)}>
                {label(scrRef)}
              </DropdownMenuItem>
            );
          })}
        </>
      )}
      {!only && (
        <>
          {history.forward.length > 0 && <DropdownMenuSeparator />}
          <DropdownMenuLabel>{STRINGS.current}</DropdownMenuLabel>
          <DropdownMenuItem disabled>{label(history.current)}</DropdownMenuItem>
          {backItems.length > 0 && <DropdownMenuSeparator />}
        </>
      )}
      {only !== 'forward' && backItems.length > 0 && (
        <>
          <DropdownMenuLabel>{STRINGS.backList}</DropdownMenuLabel>
          {backItems.map((scrRef, index) => (
            <DropdownMenuItem key={`b${label(scrRef)}`} onSelect={() => history.go(-(index + 1))}>
              {label(scrRef)}
            </DropdownMenuItem>
          ))}
        </>
      )}
    </>
  );
}

/** A small chevron that opens the menu of where back or forward leads. */
function HistoryMenuButton({
  history,
  only,
  className,
}: {
  history: ReferenceHistory;
  only: 'back' | 'forward';
  className?: string;
}) {
  const isEmpty = only === 'back' ? history.back.length === 0 : history.forward.length === 0;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn('tw:h-8 tw:w-5', className)}
          aria-label={STRINGS.history}
          disabled={isEmpty}
        >
          <ChevronDown className="tw:size-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <HistoryMenuItems history={history} only={only} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The book/chapter/verse control as the unified design has it: outlined, with a bookmark. */
function Reference({
  history,
  isBookmarked = true,
  variant,
  className,
}: {
  history: ReferenceHistory;
  isBookmarked?: boolean;
  variant?: 'ghost';
  className?: string;
}) {
  const [localizedStrings] = useLocalizedStrings([...BOOK_CHAPTER_CONTROL_STRING_KEYS]);
  const text = label(history.current);
  return (
    <BookChapterControl
      scrRef={history.current}
      handleSubmit={history.pick}
      className={cn('tw:w-fit tw:max-w-none tw:min-w-40 tw:shrink-0', className)}
      triggerVariant={variant}
      showTriggerChevron={false}
      triggerContent={
        <>
          {isBookmarked && (
            <Bookmark className="tw:me-2 tw:size-4 tw:shrink-0 tw:opacity-50" aria-hidden />
          )}
          <ToolbarCompoundLabel primary={text} fullText={text} />
        </>
      }
      localizedStrings={localizedStrings}
    />
  );
}

/** A bordered group whose parts read as one control. */
function Joined({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'tw:flex tw:h-9 tw:shrink-0 tw:items-center tw:rounded-lg tw:border tw:bg-background tw:shadow-xs',
        className,
      )}
    >
      {children}
    </div>
  );
}

const DIVIDER = <span className="tw:h-5 tw:w-px tw:shrink-0 tw:bg-border" aria-hidden />;

// #endregion

// #region variants

type ControlsProps = { history: ReferenceHistory };

type Variant = {
  id: string;
  name: string;
  note: string;
  Controls: (props: ControlsProps) => ReactNode;
};

const VARIANTS: Variant[] = [
  {
    id: 'arrows',
    name: 'Arrows',
    note: 'Two plain icon buttons before the reference, as Power has them.',
    Controls: ({ history }: ControlsProps) => (
      <>
        <StepButton history={history} direction="back" icon={<ArrowLeft />} />
        <StepButton history={history} direction="forward" icon={<ArrowRight />} />
        <Reference history={history} />
      </>
    ),
  },
  {
    id: 'pill',
    name: 'Arrows in a pill',
    note: 'The current Simple look: a muted pill with a divider between the arrows.',
    Controls: ({ history }: ControlsProps) => (
      <>
        <div className="tw:flex tw:items-center tw:gap-0.5 tw:rounded-full tw:bg-muted/50 tw:p-0.5">
          <StepButton
            history={history}
            direction="back"
            icon={<ArrowLeft />}
            className="tw:rounded-full"
          />
          {DIVIDER}
          <StepButton
            history={history}
            direction="forward"
            icon={<ArrowRight />}
            className="tw:rounded-full"
          />
        </div>
        <Reference history={history} />
      </>
    ),
  },
  {
    id: 'bookmark-icons',
    name: 'Bookmark arrows',
    note: 'The unified design: each button is a bookmark holding its arrow.',
    Controls: ({ history }: ControlsProps) => (
      <>
        <StepButton history={history} direction="back" icon={<BookmarkArrow direction="left" />} />
        <StepButton
          history={history}
          direction="forward"
          icon={<BookmarkArrow direction="right" />}
        />
        <Reference history={history} />
      </>
    ),
  },
  {
    id: 'segmented',
    name: 'Segmented pair',
    note: 'The two arrows joined in one outlined control, apart from the reference.',
    Controls: ({ history }: ControlsProps) => (
      <>
        <Joined>
          <StepButton
            history={history}
            direction="back"
            icon={<ArrowLeft />}
            className="tw:rounded-e-none"
          />
          {DIVIDER}
          <StepButton
            history={history}
            direction="forward"
            icon={<ArrowRight />}
            className="tw:rounded-s-none"
          />
        </Joined>
        <Reference history={history} />
      </>
    ),
  },
  {
    id: 'split',
    name: 'Split buttons',
    note: 'Each arrow with its own chevron: click to go one step, or open the list to jump.',
    Controls: ({ history }: ControlsProps) => (
      <>
        <Joined>
          <StepButton
            history={history}
            direction="back"
            icon={<ArrowLeft />}
            className="tw:rounded-e-none"
          />
          <HistoryMenuButton history={history} only="back" className="tw:rounded-none" />
          {DIVIDER}
          <StepButton
            history={history}
            direction="forward"
            icon={<ArrowRight />}
            className="tw:rounded-none"
          />
          <HistoryMenuButton history={history} only="forward" className="tw:rounded-s-none" />
        </Joined>
        <Reference history={history} />
      </>
    ),
  },
  {
    id: 'inside',
    name: 'Inside the reference, split',
    note: 'Back and forward are the ends of the reference control: one outline, three parts.',
    Controls: ({ history }: ControlsProps) => (
      <Joined>
        <StepButton
          history={history}
          direction="back"
          icon={<ArrowLeft />}
          className="tw:rounded-e-none"
        />
        {DIVIDER}
        <Reference history={history} variant="ghost" className="tw:rounded-none tw:border-0" />
        {DIVIDER}
        <StepButton
          history={history}
          direction="forward"
          icon={<ArrowRight />}
          className="tw:rounded-s-none"
        />
      </Joined>
    ),
  },
  {
    id: 'inside-bookmark',
    name: 'Inside the reference, bookmark arrows',
    note: 'The ends of the reference control are the bookmark arrows; no separate bookmark.',
    Controls: ({ history }: ControlsProps) => (
      <Joined>
        <StepButton
          history={history}
          direction="back"
          icon={<BookmarkArrow direction="left" />}
          className="tw:rounded-e-none"
        />
        {DIVIDER}
        <Reference
          history={history}
          variant="ghost"
          isBookmarked={false}
          className="tw:rounded-none tw:border-0"
        />
        {DIVIDER}
        <StepButton
          history={history}
          direction="forward"
          icon={<BookmarkArrow direction="right" />}
          className="tw:rounded-s-none"
        />
      </Joined>
    ),
  },
  {
    id: 'inside-split',
    name: 'Inside the reference, split with lists',
    note: 'As above, with a chevron by each arrow for jumping several steps.',
    Controls: ({ history }: ControlsProps) => (
      <Joined>
        <StepButton
          history={history}
          direction="back"
          icon={<ArrowLeft />}
          className="tw:rounded-e-none"
        />
        <HistoryMenuButton history={history} only="back" className="tw:rounded-none" />
        {DIVIDER}
        <Reference history={history} variant="ghost" className="tw:rounded-none tw:border-0" />
        {DIVIDER}
        <HistoryMenuButton history={history} only="forward" className="tw:rounded-none" />
        <StepButton
          history={history}
          direction="forward"
          icon={<ArrowRight />}
          className="tw:rounded-s-none"
        />
      </Joined>
    ),
  },
  {
    id: 'history-menu',
    name: 'Back plus a history menu',
    note: 'Only Back stays a button; forward and older references are in one history menu.',
    Controls: ({ history }: ControlsProps) => (
      <>
        <StepButton history={history} direction="back" icon={<ArrowLeft />} />
        <DropdownMenu>
          <WithTooltip text={STRINGS.history}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="tw:h-8 tw:w-8"
                aria-label={STRINGS.history}
              >
                <History />
              </Button>
            </DropdownMenuTrigger>
          </WithTooltip>
          <DropdownMenuContent align="start">
            <HistoryMenuItems history={history} />
          </DropdownMenuContent>
        </DropdownMenu>
        <Reference history={history} />
      </>
    ),
  },
  {
    id: 'curved',
    name: 'Curved arrows',
    note: 'For comparison: curved arrows read as Undo and Redo, which sit just below.',
    Controls: ({ history }: ControlsProps) => (
      <>
        <StepButton history={history} direction="back" icon={<CornerUpLeft />} />
        <StepButton history={history} direction="forward" icon={<CornerUpRight />} />
        <Reference history={history} />
      </>
    ),
  },
];

/** One variant: the title bar with its controls, the editor's toolbar, and a line of text. */
function VariantRow({ variant }: { variant: Variant }) {
  const history = useHistory();
  const { Controls } = variant;
  return (
    <section className="tw:flex tw:flex-col tw:gap-2" aria-labelledby={`variant-${variant.id}`}>
      <div className="tw:flex tw:items-baseline tw:gap-3">
        <h2 id={`variant-${variant.id}`} className="tw:text-sm tw:font-semibold">
          {variant.name}
        </h2>
        <p className="tw:text-sm tw:text-muted-foreground">{variant.note}</p>
      </div>
      <div className="tw:overflow-hidden tw:rounded-lg tw:border tw:bg-sidebar tw:shadow-sm">
        <CurrentAppToolbar
          mode="simple"
          isUserMenuIconPerMode
          referenceControlsSlot={
            <TooltipProvider delayDuration={300}>
              <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-1">
                <Controls history={history} />
              </div>
            </TooltipProvider>
          }
        />
        <div className="tw:mx-2 tw:mb-2 tw:overflow-hidden tw:rounded-md tw:border tw:bg-background">
          <SimpleEditorToolbar onEditTeamLayout={() => {}} />
          <p className="tw:px-6 tw:py-3 tw:font-serif tw:text-base">
            <sup className="tw:me-1 tw:text-muted-foreground">1</sup>
            {STRINGS.lineOne}
          </p>
        </div>
      </div>
    </section>
  );
}

// #endregion

function HistoryButtonsVariants() {
  return (
    <div className="tw:flex tw:min-h-screen tw:flex-col tw:gap-8 tw:bg-muted/40 tw:px-6 tw:py-6">
      {VARIANTS.map((variant) => (
        <VariantRow key={variant.id} variant={variant} />
      ))}
    </div>
  );
}

const meta: Meta<typeof HistoryButtonsVariants> = {
  title: 'Design ideas/Back and forward buttons',
  component: HistoryButtonsVariants,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '⚠️ **Prototype only.** Variants of the title bar’s back and forward reference buttons, ' +
          'each in the Simple title bar from the unified design over the editor toolbar with Undo ' +
          'and Redo. Each row keeps its own history.',
      },
    },
  },
  tags: ['!autodocs'],
};
export default meta;

type Story = StoryObj<typeof HistoryButtonsVariants>;

export const Variants: Story = {};
