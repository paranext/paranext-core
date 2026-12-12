/**
 * The combined design's project text: Simple's middle column under its editor toolbar. It shows the
 * draft chapter, dimmed around an {@link EditorFocus}, or a bet's {@link EditorTakeover} in its
 * place.
 */
import { Button, TooltipProvider } from 'platform-bible-react';
import { X } from 'lucide-react';
import { Fragment, type ReactNode, useEffect, useRef } from 'react';
import { COMBINED_BOOK_NAME, COMBINED_CHAPTER } from './combined-text.data';
import { type EditorFocus, type TextMark, useCombinedEditor } from './combined-editor.context';

const STRINGS = {
  backToProjectText: 'Back to project text',
};

/** Splits a verse into plain runs and marked runs: each mark at its offset, or its first occurrence. */
function markVerse(text: string, marks: readonly TextMark[]): ReactNode {
  const ranges = marks
    .map((mark) => ({
      start:
        mark.start !== undefined && text.startsWith(mark.text, mark.start)
          ? mark.start
          : text.indexOf(mark.text),
      length: mark.text.length,
    }))
    .filter((range) => range.start >= 0)
    .sort((a, b) => a.start - b.start);
  if (ranges.length === 0) return text;
  const parts: ReactNode[] = [];
  let at = 0;
  ranges.forEach((range) => {
    if (range.start < at) return;
    if (range.start > at) parts.push(text.slice(at, range.start));
    parts.push(
      <mark
        key={range.start}
        className="tw:rounded-sm tw:bg-yellow-200 tw:px-0.5 tw:text-inherit tw:dark:bg-yellow-700/60"
      >
        {text.slice(range.start, range.start + range.length)}
      </mark>,
    );
    at = range.start + range.length;
  });
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}

function isInRange(verse: number, focus: EditorFocus | undefined) {
  return !focus || (verse >= focus.range.start && verse <= focus.range.end);
}

/** The draft chapter, verse by verse, with the focus applied. */
function ChapterWithFocus() {
  const { verses, focus, showProjectText } = useCombinedEditor();
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const scrollRef = useRef<HTMLDivElement>(null);

  // Bring the focused range into view each time a card is clicked.
  useEffect(() => {
    if (!focus) return;
    const target = scrollRef.current?.querySelector(`[data-verse="${focus.range.start}"]`);
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [focus]);

  return (
    <div ref={scrollRef} className="tw:flex-1 tw:overflow-auto">
      <div className="tw:mx-auto tw:max-w-[42rem] tw:px-6 tw:py-4 tw:font-serif tw:text-base tw:leading-7">
        <h3 className="tw:mb-2 tw:text-center tw:text-lg tw:font-semibold">{COMBINED_BOOK_NAME}</h3>
        <div>
          <span className="tw:me-1 tw:align-top tw:text-2xl tw:font-bold">{COMBINED_CHAPTER}</span>
          {verses.map((text, index) => {
            const verse = index + 1;
            const isDimmed = !isInRange(verse, focus);
            const marks = focus?.marks?.filter((mark) => mark.verse === verse) ?? [];
            return (
              <Fragment key={verse}>
                {/* A verse is plain text in the editor; clicking it is clicking into the text. */}
                {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
                <span
                  data-verse={verse}
                  onClick={() => {
                    if (!focus) return;
                    if (focus.endsOnClick === 'anywhere' || isDimmed) showProjectText();
                  }}
                  className={
                    isDimmed
                      ? `tw:opacity-50 tw:transition-opacity ${focus?.isUndimmedOnHover ? 'tw:hover:opacity-100' : ''}`
                      : 'tw:transition-opacity'
                  }
                >
                  {verse > 1 && (
                    <sup className="tw:me-0.5 tw:text-xs tw:text-muted-foreground">{verse}</sup>
                  )}
                  {marks.length > 0 ? markVerse(text, marks) : text}{' '}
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
      </div>
    </div>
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

function ProjectTextOrTakeover() {
  const { takeover, showProjectText } = useCombinedEditor();
  if (!takeover) return <ChapterWithFocus />;
  return (
    <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
      <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:bg-muted/40 tw:px-3 tw:py-1.5">
        <div className="tw:min-w-0 tw:flex-1 tw:text-sm tw:font-medium">{takeover.title}</div>
        {takeover.actions}
        <Button
          variant="ghost"
          size="icon"
          className="tw:size-7"
          aria-label={STRINGS.backToProjectText}
          title={STRINGS.backToProjectText}
          onClick={showProjectText}
        >
          <X className="tw:size-4" />
        </Button>
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">{takeover.content}</div>
    </div>
  );
}
