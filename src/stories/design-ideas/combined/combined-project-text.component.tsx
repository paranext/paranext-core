/**
 * The combined design's project text: Simple's middle column under its editor toolbar. It shows the
 * draft chapter, dimmed around an {@link EditorFocus}, or a bet's {@link EditorTakeover} in its
 * place.
 */
import {
  Button,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  TooltipProvider,
} from 'platform-bible-react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { Fragment, type MouseEvent, type ReactNode, useEffect, useRef } from 'react';
import {
  COMBINED_BOOK,
  COMBINED_BOOK_NAME,
  COMBINED_CHAPTER,
  GENESIS_VERSE_COUNTS,
} from './combined-text.data';
import {
  type BarTab,
  type EditorActionTarget,
  type EditorFocus,
  type TextDecoration,
  type TextMark,
  useCombinedEditor,
} from './combined-editor.context';

const STRINGS = {
  close: 'Close',
  onlyGenesis: 'This sample project has text only in Genesis.',
};

type TextRange = { start: number; end: number };

/** Where a mark or decoration sits in a verse: at its offset, or at its text's first occurrence. */
function rangeOf(text: string, run: { text: string; start?: number }): TextRange | undefined {
  const start =
    run.start !== undefined && text.startsWith(run.text, run.start)
      ? run.start
      : text.indexOf(run.text);
  return start >= 0 ? { start, end: start + run.text.length } : undefined;
}

const covers = (range: TextRange, at: number) => at >= range.start && at < range.end;

/**
 * Draws a verse with its marks (highlighted) and decorations (an icon button before the anchored
 * words, which get a dashed underline). Marks and decorations may overlap.
 */
function renderVerse(
  text: string,
  marks: readonly TextMark[],
  decorations: readonly TextDecoration[],
): ReactNode {
  const markRanges = marks.flatMap((mark) => rangeOf(text, mark) ?? []);
  const decorated = decorations.flatMap((decoration) => {
    const range = rangeOf(text, decoration);
    return range ? [{ decoration, range }] : [];
  });
  if (markRanges.length === 0 && decorated.length === 0) return text;
  const breaks = [
    ...new Set([
      0,
      text.length,
      ...markRanges.flatMap((range) => [range.start, range.end]),
      ...decorated.flatMap(({ range }) => [range.start, range.end]),
    ]),
  ].sort((x, y) => x - y);
  const parts: ReactNode[] = [];
  breaks.slice(0, -1).forEach((at, index) => {
    const end = breaks[index + 1];
    decorated
      .filter(({ range }) => range.start === at)
      .forEach(({ decoration }) =>
        parts.push(
          <button
            key={`icon-${decoration.id}`}
            type="button"
            aria-label={decoration.label}
            title={decoration.label}
            onClick={(event) => {
              // The click opens the decoration's own thing, not a click into the text.
              event.stopPropagation();
              decoration.onClick();
            }}
            className="tw:mx-0.5 tw:inline-flex tw:size-5 tw:items-center tw:justify-center tw:rounded-sm tw:align-text-bottom tw:text-muted-foreground tw:hover:bg-muted tw:hover:text-foreground tw:focus-visible:outline-2 tw:focus-visible:outline-ring"
          >
            {decoration.icon}
          </button>,
        ),
      );
    let run: ReactNode = text.slice(at, end);
    if (decorated.some(({ decoration, range }) => decoration.isUnderlined && covers(range, at)))
      run = (
        <span className="tw:underline tw:decoration-muted-foreground tw:decoration-dashed tw:underline-offset-4">
          {run}
        </span>
      );
    if (markRanges.some((range) => covers(range, at)))
      run = (
        <mark className="tw:rounded-sm tw:bg-yellow-200 tw:px-0.5 tw:text-inherit tw:dark:bg-yellow-700/60">
          {run}
        </mark>
      );
    parts.push(<Fragment key={at}>{run}</Fragment>);
  });
  return parts;
}

function isInRange(verse: number, focus: EditorFocus | undefined) {
  return !focus || (verse >= focus.range.start && verse <= focus.range.end);
}

function isDimmedVerse(verse: number, focus: EditorFocus | undefined) {
  return !!focus && focus.isOutsideDimmed !== false && !isInRange(verse, focus);
}

/** A Genesis chapter with no draft yet: its verse numbers only, as an undrafted chapter looks. */
function UndraftedChapter({
  chapter,
  verseCount,
  onVerseClick,
}: {
  chapter: number;
  verseCount: number;
  onVerseClick: (verse: number) => void;
}) {
  return (
    <div>
      <span className="tw:me-1 tw:align-top tw:text-2xl tw:font-bold">{chapter}</span>
      {Array.from({ length: verseCount }, (_, index) => index + 1).map((verse) => (
        // A verse is plain text in the editor; clicking it is clicking into the text.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <span
          key={verse}
          data-verse={verse}
          className="tw:me-3"
          onClick={() => onVerseClick(verse)}
        >
          {verse > 1 && <sup className="tw:text-xs tw:text-muted-foreground">{verse}</sup>}
        </span>
      ))}
    </div>
  );
}

/** The chapter the title bar points at; Genesis 1 is the draft, with the focus applied. */
function ChapterWithFocus() {
  const {
    verses,
    focus,
    showProjectText,
    location,
    textDecorations,
    scrollRequest,
    followVerse,
    editorActions,
    isVerseSpotlit,
    takeover,
  } = useCombinedEditor();
  // A spotlight on the current verse dims the others, the way a focus does, while nothing else
  // holds the editor; a dimmed verse shows undimmed under the pointer, and clicking it moves there.
  const isSpotlightDimmed = (verse: number) =>
    isVerseSpotlit && !focus && !takeover && verse !== location.verse;
  const actions = Object.values(editorActions).flat();
  const actionTargetRef = useRef<EditorActionTarget | undefined>(undefined);
  const decorationsInChapter = Object.values(textDecorations)
    .flat()
    .filter((decoration) => decoration.chapter === location.chapter);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const scrollRef = useRef<HTMLDivElement>(null);

  // Bring the focused range into view each time a card is clicked.
  useEffect(() => {
    if (!focus) return;
    const target = scrollRef.current?.querySelector(`[data-verse="${focus.range.start}"]`);
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [focus]);

  // Follow the title bar's reference control to its chapter and verse. A verse clicked in the text
  // moves the reference too, but asks for no scroll.
  useEffect(() => {
    if (focus) return;
    const target = scrollRef.current?.querySelector(`[data-verse="${location.verse}"]`);
    if (location.verse <= 1) scrollRef.current?.scrollTo({ top: 0 });
    else target?.scrollIntoView({ block: 'center' });
    // Only a scroll request scrolls; a focus ending leaves the text where it is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollRequest]);

  /** Remembers which verse a right-click was on, and the words selected there, for the menu. */
  const captureActionTarget = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const verseElement = event.target.closest('[data-verse]');
    const verse = Number(verseElement?.getAttribute('data-verse') ?? location.verse);
    const selectedText = window.getSelection()?.toString().trim() || undefined;
    actionTargetRef.current = { chapter: location.chapter, verse, selectedText };
  };

  if (location.book !== COMBINED_BOOK)
    return (
      <div className="tw:flex tw:flex-1 tw:items-center tw:justify-center tw:p-6 tw:text-sm tw:text-muted-foreground">
        {STRINGS.onlyGenesis}
      </div>
    );
  const isDrafted = location.chapter === COMBINED_CHAPTER;

  const chapter = (
    <div ref={scrollRef} className="tw:flex-1 tw:overflow-auto">
      <div className="tw:mx-auto tw:max-w-[42rem] tw:px-6 tw:py-4 tw:font-serif tw:text-base tw:leading-7">
        <h3 className="tw:mb-2 tw:text-center tw:text-lg tw:font-semibold">{COMBINED_BOOK_NAME}</h3>
        {!isDrafted && (
          <UndraftedChapter
            chapter={location.chapter}
            verseCount={GENESIS_VERSE_COUNTS[location.chapter - 1] ?? 0}
            onVerseClick={followVerse}
          />
        )}
        {isDrafted && (
          <div>
            <span className="tw:me-1 tw:align-top tw:text-2xl tw:font-bold">
              {COMBINED_CHAPTER}
            </span>
            {verses.map((text, index) => {
              const verse = index + 1;
              const isSpotlightOnly = isSpotlightDimmed(verse);
              const isDimmed = isDimmedVerse(verse, focus) || isSpotlightOnly;
              const isOutsideRange = !isInRange(verse, focus);
              const marks = focus?.marks?.filter((mark) => mark.verse === verse) ?? [];
              const decorations = decorationsInChapter.filter(
                (decoration) => decoration.verse === verse,
              );
              return (
                <Fragment key={verse}>
                  {/* A verse is plain text in the editor; clicking it is clicking into the text. */}
                  {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
                  <span
                    data-verse={verse}
                    onClick={() => {
                      if (focus && (focus.endsOnClick === 'anywhere' || isOutsideRange))
                        showProjectText();
                      followVerse(verse);
                    }}
                    className={
                      isDimmed
                        ? `tw:opacity-50 tw:transition-opacity ${focus?.isUndimmedOnHover || isSpotlightOnly ? 'tw:hover:opacity-100' : ''}`
                        : 'tw:transition-opacity'
                    }
                  >
                    {verse > 1 && (
                      <sup className="tw:me-0.5 tw:text-xs tw:text-muted-foreground">{verse}</sup>
                    )}
                    {renderVerse(text, marks, decorations)}{' '}
                  </span>
                  {focus?.annotation && focus.range.end === verse && (
                    <div className="tw:my-3 tw:font-sans tw:text-sm tw:leading-normal">
                      {focus.annotation}
                    </div>
                  )}
                </Fragment>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
  if (actions.length === 0) return chapter;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild onContextMenu={captureActionTarget}>
        {chapter}
      </ContextMenuTrigger>
      <ContextMenuContent>
        {actions.map((action) => (
          <ContextMenuItem
            key={action.id}
            onSelect={() => {
              const target = actionTargetRef.current;
              if (target) action.onSelect(target);
            }}
          >
            {action.label}
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** The editor body: the chapter, or a bet's takeover under a bar that closes it. */
export function CombinedProjectText() {
  return (
    // The project editor panel has no tooltip provider of its own, and bets' content uses tooltips.
    <TooltipProvider>
      <ProjectTextOrTakeover />
    </TooltipProvider>
  );
}

/** The shortcut of each step direction, as its tooltip names it. */
const STEP_SHORTCUT = {
  previous: { key: 'ArrowUp', label: 'Alt+↑' },
  next: { key: 'ArrowDown', label: 'Alt+↓' },
} as const;

/**
 * The text between a bar's buttons as a ghost button that brings the tab it came from forward, e.g.
 * the Find tab from "3 of 12".
 */
export function BarTitleButton({
  tab,
  className = '',
  children,
}: {
  tab: BarTab;
  className?: string;
  children: ReactNode;
}) {
  const { activateTab } = useCombinedEditor();
  return (
    <Button
      variant="ghost"
      size="sm"
      title={`Open ${tab.label}`}
      className={`tw:h-auto tw:min-h-7 tw:min-w-0 tw:flex-1 tw:justify-start tw:px-2 tw:py-0.5 tw:text-start tw:font-normal tw:whitespace-normal ${className}`}
      onClick={() => activateTab(tab.tabId)}
    >
      {children}
    </Button>
  );
}

/**
 * Previous or Next in a bar at the top of the project editor (or a dialog's header): an outline
 * button with an up or down arrow, whose text hides when the bar is narrow. Alt+Up and Alt+Down
 * press it, except while a dialog it is not in is open.
 */
export function BarStepButton({
  direction,
  label,
  isDisabled = false,
  disabledReason,
  onClick,
}: {
  direction: 'previous' | 'next';
  label: string;
  isDisabled?: boolean;
  /** Why the button is disabled, shown as its tooltip while it is. */
  disabledReason?: string;
  onClick: () => void;
}) {
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const ref = useRef<HTMLSpanElement>(null);
  const shortcut = STEP_SHORTCUT[direction];
  const onClickRef = useRef(onClick);
  onClickRef.current = onClick;

  useEffect(() => {
    if (isDisabled) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.key !== shortcut.key) return;
      const openDialog = document.querySelector('[role="dialog"][data-state="open"]');
      if (openDialog && !openDialog.contains(ref.current)) return;
      event.preventDefault();
      onClickRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDisabled, shortcut.key]);

  const tooltip = `${label} (${shortcut.label})`;
  const text = <span className="tw:hidden tw:@lg:inline">{label}</span>;
  const Icon = direction === 'previous' ? ArrowUp : ArrowDown;
  return (
    // A disabled button gets no pointer events, so the span carries the tooltip then.
    <span
      ref={ref}
      className="tw:inline-flex tw:shrink-0"
      title={isDisabled ? (disabledReason ?? label) : undefined}
    >
      <Button
        variant="outline"
        size="sm"
        className="tw:h-7 tw:shrink-0"
        aria-label={label}
        aria-keyshortcuts={`Alt+${shortcut.key}`}
        title={tooltip}
        disabled={isDisabled}
        onClick={onClick}
      >
        <Icon />
        {text}
      </Button>
    </span>
  );
}

/** The bar's way back to the project text: ✕, its tooltip saying what it closes. */
function BarCloseButton({ label }: { label?: string }) {
  const { showProjectText } = useCombinedEditor();
  const closeLabel = label ?? STRINGS.close;
  return (
    <Button
      variant="ghost"
      size="icon"
      className="tw:size-7 tw:shrink-0"
      aria-label={closeLabel}
      title={closeLabel}
      onClick={showProjectText}
    >
      <X className="tw:size-4" />
    </Button>
  );
}

/** The bar at the top of the project editor: as tall as the side columns' headers, or taller. */
const BAR_CLASS_NAME =
  'tw:@container tw:box-border tw:flex tw:min-h-11 tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:bg-muted/40 tw:px-3 tw:py-1.5';

function ProjectTextOrTakeover() {
  const { takeover, focus } = useCombinedEditor();
  if (!takeover && focus?.toolbar)
    return (
      <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
        <div className={BAR_CLASS_NAME}>
          <div className="tw:flex tw:min-w-0 tw:flex-1 tw:items-center tw:gap-2">
            {focus.toolbar}
          </div>
          <BarCloseButton label={focus.closeLabel} />
        </div>
        <ChapterWithFocus />
      </div>
    );
  if (!takeover) return <ChapterWithFocus />;
  return (
    <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
      <div className={BAR_CLASS_NAME}>
        {takeover.previous && (
          <BarStepButton
            direction="previous"
            label={takeover.previous.label}
            isDisabled={!takeover.previous.onSelect}
            disabledReason={takeover.previous.disabledReason}
            onClick={() => takeover.previous?.onSelect?.()}
          />
        )}
        {takeover.next && (
          <BarStepButton
            direction="next"
            label={takeover.next.label}
            isDisabled={!takeover.next.onSelect}
            disabledReason={takeover.next.disabledReason}
            onClick={() => takeover.next?.onSelect?.()}
          />
        )}
        {takeover.openTab ? (
          <BarTitleButton tab={takeover.openTab} className="tw:text-sm tw:font-medium">
            {takeover.title}
          </BarTitleButton>
        ) : (
          <div className="tw:min-w-0 tw:flex-1 tw:text-sm tw:font-medium">{takeover.title}</div>
        )}
        {takeover.actions}
        <BarCloseButton label={takeover.closeLabel} />
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">{takeover.content}</div>
    </div>
  );
}
