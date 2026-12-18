/**
 * The combined design's project text: Simple's middle column under its editor toolbar. It shows the
 * draft chapter, dimmed around an {@link EditorFocus} or an {@link EditorHighlight}'s matches, or a
 * bet's {@link EditorTakeover} in its place.
 */
import {
  Button,
  MARKER_MENU_STRING_KEYS,
  MarkerMenu,
  type MarkerMenuItem,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  TooltipProvider,
} from 'platform-bible-react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp } from 'lucide-react';
import {
  Fragment,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getLocalizedStrings } from '../../../../.storybook/localization.utils';
import { PARAGRAPH_STYLE_TRIGGER_STRING_KEYS } from '../../../../extensions/src/platform-scripture-editor/src/paragraph-style-trigger.component';
import {
  CharacterMarkerControl,
  CHARACTER_MARKER_CONTROL_STRING_KEYS,
} from '../../../../extensions/src/platform-scripture-editor/src/character-marker-control/character-marker-control.component';
import { PARAGRAPH_MARKERS } from '../simple-editor-toolbar.component';
import {
  bookInfo,
  COMBINED_BOOK,
  COMBINED_CHAPTER,
  DRAFT_GENESIS_1_PARAGRAPHS,
  otherDraftedChapter,
} from './combined-text.data';
import {
  canEditChapter,
  EditableVerseText,
  setOtherDraftVerse,
  useOtherDraftVerses,
} from './combined-chapter-editing';
import { useRole } from './combined-design-options';
import {
  type BarTab,
  type EditorActionTarget,
  type EditorBar,
  type EditorFocus,
  type TextDecoration,
  type TextMark,
  useCombinedEditor,
} from './combined-editor.context';

const STRINGS = {
  previousMatch: 'Previous occurrence',
  nextMatch: 'Next occurrence',
  matchPosition: '{index} of {count}',
  close: 'Close',
  onlyGenesis: 'This sample project has text only in Genesis, Exodus and John.',
  paragraphStyle: (marker: string, styleName: string | undefined) =>
    `Paragraph style: ${marker}${styleName ? ` - ${styleName}` : ''}`,
};

/** The paragraph-style menu's search placeholder, as the editor's paragraph-style trigger has it. */
const PARAGRAPH_SEARCH_PLACEHOLDER_KEY = '%markerMenu_searchPlaceholder_paragraph%';

const LOCALIZED_STRINGS = getLocalizedStrings([
  ...PARAGRAPH_STYLE_TRIGGER_STRING_KEYS,
  ...CHARACTER_MARKER_CONTROL_STRING_KEYS,
  ...MARKER_MENU_STRING_KEYS,
]);

/** The character styles the right gutter's control offers, as the editor's character-marker menu. */
const CHARACTER_STYLES: readonly { marker: string; title: string }[] = [
  { marker: 'wj', title: 'Words of Jesus' },
  { marker: 'nd', title: 'Name of deity' },
  { marker: 'add', title: 'Added text' },
  { marker: 'qt', title: 'Quoted text' },
  { marker: 'bk', title: 'Book title' },
  { marker: 'em', title: 'Emphasis' },
];

/** Each paragraph's marker by its index in {@link DRAFT_GENESIS_1_PARAGRAPHS}, as the user set it. */
type ParagraphStyles = {
  paragraphMarkers: readonly string[];
  setParagraphMarker: (index: number, marker: string) => void;
  /** The character style picked in the right gutter. Picking one changes no text. */
  characterMarker: string | undefined;
  setCharacterMarker: (marker: string | undefined) => void;
};

/**
 * The paragraph-style colors of the Simple editor's gutter (`_usj-nodes.scss`,
 * `.psc-gutter-markers`).
 */
const GUTTER_MARKER_CLASS_NAME =
  'tw:absolute tw:end-full tw:top-0 tw:me-2 tw:cursor-pointer tw:rounded-sm tw:px-1 tw:font-mono tw:text-xs tw:leading-7 tw:whitespace-nowrap tw:select-none tw:hover:bg-muted tw:hover:text-foreground tw:focus-visible:outline-2 tw:focus-visible:outline-ring tw:data-[state=open]:bg-muted';
const GUTTER_MARKER_REST_CLASS_NAME = 'tw:font-normal tw:text-[rgba(196,149,106,0.45)]';
const GUTTER_MARKER_CURRENT_CLASS_NAME = 'tw:font-bold tw:text-[#c4956a]';

/**
 * A paragraph's marker in the left gutter at the start of its first line, right-aligned against the
 * text, as the Simple editor draws it; the current paragraph's marker is bold in the full accent.
 * Clicking it opens the paragraph-style menu for that paragraph.
 */
function GutterMarker({
  marker,
  isCurrent,
  onMarkerChange,
}: {
  marker: string;
  isCurrent: boolean;
  onMarkerChange: (marker: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const items = useMemo<MarkerMenuItem[]>(
    () =>
      PARAGRAPH_MARKERS.map((item) => ({
        ...item,
        action: () => {
          if (item.marker) onMarkerChange(item.marker);
          setIsOpen(false);
        },
      })),
    [onMarkerChange],
  );
  const label = STRINGS.paragraphStyle(
    marker,
    PARAGRAPH_MARKERS.find((item) => item.marker === marker)?.title,
  );
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-gutter-marker={marker}
          aria-label={label}
          title={label}
          className={`${GUTTER_MARKER_CLASS_NAME} ${isCurrent ? GUTTER_MARKER_CURRENT_CLASS_NAME : GUTTER_MARKER_REST_CLASS_NAME}`}
        >
          {marker}
        </button>
      </PopoverTrigger>
      {/* The editor's paragraph-style menu, as `ParagraphStyleTrigger` opens it. */}
      <PopoverContent
        align="start"
        className="tw:w-96 tw:max-w-(--radix-popover-content-available-width) tw:p-0 tw:font-sans"
      >
        <MarkerMenu
          localizedStrings={LOCALIZED_STRINGS}
          markerMenuItems={items}
          searchPlaceholder={LOCALIZED_STRINGS[PARAGRAPH_SEARCH_PLACEHOLDER_KEY]}
          defaultHighlightedMarker={marker}
        />
      </PopoverContent>
    </Popover>
  );
}

/**
 * The right gutter's character-style control: an icon button that opens the editor's
 * character-marker menu.
 */
function CharacterStyleControl({
  characterMarker,
  onCharacterMarkerChange,
}: {
  characterMarker: string | undefined;
  onCharacterMarkerChange: (marker: string | undefined) => void;
}) {
  const items = useMemo<MarkerMenuItem[]>(
    () =>
      CHARACTER_STYLES.map((style) => ({
        marker: style.marker,
        title: style.title,
        selectionState: style.marker === characterMarker ? 'all' : 'none',
        action: () =>
          onCharacterMarkerChange(style.marker === characterMarker ? undefined : style.marker),
      })),
    [characterMarker, onCharacterMarkerChange],
  );
  return (
    <CharacterMarkerControl
      className="tw:h-7 tw:gap-0.5 tw:px-1 tw:font-sans"
      isLabelHidden
      currentMarker={characterMarker}
      currentMarkerLabel={CHARACTER_STYLES.find((style) => style.marker === characterMarker)?.title}
      isMixed={false}
      isSyncBlocked={false}
      markerMenuItems={items}
      menuAlign="end"
      menuDirection="ltr"
      onOpen={() => {}}
      onClose={() => {}}
      localizedStrings={LOCALIZED_STRINGS}
    />
  );
}

/**
 * Where the current paragraph is in the text column, and the top of the current verse's first line,
 * in pixels from the column's top-left corner.
 */
type CurrentPlace = { top: number; left: number; width: number; height: number; verseTop: number };

/** How far the current paragraph's ring stands off its text, in pixels. */
const RING_PADDING = { block: 4, inline: 8 };

/** Extra start indent for a poetry paragraph's verses, by marker. */
function poetryIndentClassName(marker: string) {
  if (marker === 'q1') return 'tw:block tw:ps-6';
  if (marker === 'q2') return 'tw:block tw:ps-12';
  return '';
}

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

/** A run of words to mark; an emphasised one (a highlight's selected match) is outlined too. */
type VerseMark = TextMark & { isEmphasised?: boolean };

/**
 * Draws a verse with its marks (highlighted) and decorations (an icon button before the anchored
 * words, which get a dashed underline). Marks and decorations may overlap.
 */
function renderVerse(
  text: string,
  marks: readonly VerseMark[],
  decorations: readonly TextDecoration[],
): ReactNode {
  const markRanges = marks.flatMap((mark) => {
    const range = rangeOf(text, mark);
    return range ? [{ ...range, isEmphasised: !!mark.isEmphasised }] : [];
  });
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
            // Not part of the verse's text when the verse is edited.
            contentEditable={false}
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
    const coveringMarks = markRanges.filter((range) => covers(range, at));
    if (coveringMarks.length > 0)
      run = (
        <mark
          className={`tw:rounded-sm tw:px-0.5 tw:text-inherit ${
            coveringMarks.some((range) => range.isEmphasised)
              ? 'tw:bg-yellow-300 tw:outline-2 tw:outline-offset-1 tw:outline-ring tw:dark:bg-yellow-600'
              : 'tw:bg-yellow-200 tw:dark:bg-yellow-700/60'
          }`}
        >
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

/**
 * The chapter the title bar points at; Genesis 1 is the draft, with the focus applied. Its
 * paragraphs' markers stand in a gutter at the text's start. Unless a focus holds the editor, the
 * paragraph holding the current verse has a primary ring, and the character-style control stands in
 * the gutter at the text's end, level with the current verse's first line.
 */
function ChapterWithFocus({ styles }: { styles: ParagraphStyles }) {
  const {
    verses,
    focus,
    highlight,
    endFocus,
    location,
    textDecorations,
    scrollRequest,
    followVerse,
    editorActions,
    isVerseSpotlit,
    setVerseText,
  } = useCombinedEditor();
  const role = useRole();
  // A spotlight on the current verse dims the others, the way a focus does, while no focus or
  // highlight holds the editor; a dimmed verse shows undimmed under the pointer, and clicking it
  // moves there.
  const isSpotlightDimmed = (verse: number) =>
    isVerseSpotlit && !focus && !highlight && verse !== location.verse;
  const selectedMatch =
    highlight?.selectedMatch === undefined ? undefined : highlight.matches[highlight.selectedMatch];
  const actions = Object.values(editorActions).flat();
  const actionTargetRef = useRef<EditorActionTarget | undefined>(undefined);
  const decorationsInChapter = Object.values(textDecorations)
    .flat()
    .filter((decoration) => decoration.chapter === location.chapter);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const scrollRef = useRef<HTMLDivElement>(null);
  // The column element itself, not a ref object: it is replaced whenever the chapter moves in or
  // out of its context menu, and the resize observer below must follow the one on screen.
  // React calls a ref with null when its element goes.
  // eslint-disable-next-line no-null/no-null
  const [column, setColumn] = useState<HTMLDivElement | null>(null);
  const [currentPlace, setCurrentPlace] = useState<CurrentPlace>();
  // Bumped when the column resizes, to measure the current paragraph's place again.
  const [layoutVersion, setLayoutVersion] = useState(0);
  const isGenesisShown = location.book === COMBINED_BOOK && location.chapter === COMBINED_CHAPTER;
  // Another drafted chapter (Exodus 1, John 1) shows without the bets' marks, decorations and
  // paragraph styles: they belong to Genesis 1.
  const otherDraft = isGenesisShown
    ? undefined
    : otherDraftedChapter(location.book, location.chapter);
  const otherDraftVerses = useOtherDraftVerses(location.book, location.chapter, otherDraft?.verses);
  // The chapters assigned to the current user take an insertion point; the others are read-only.
  const isEditable = canEditChapter(role, location.book, location.chapter);
  const commitVerse = (verse: number, text: string) => {
    if (otherDraft) setOtherDraftVerse(location.book, location.chapter, verse, text);
    else if (text !== verses[verse - 1]) setVerseText(verse, text);
  };
  const paragraphs = otherDraft?.paragraphs ?? DRAFT_GENESIS_1_PARAGRAPHS;
  const isDraftShown = isGenesisShown || !!otherDraft;
  // A focus dims the text around its own range, so the ring and the control give way to it.
  const isCurrentMarked = isDraftShown && !focus;
  const currentParagraphIndex = paragraphs.findIndex(
    (paragraph) =>
      'startVerse' in paragraph &&
      location.verse >= paragraph.startVerse &&
      location.verse <= paragraph.endVerse,
  );

  // The text column rewraps as the panel resizes, which moves the current paragraph.
  useEffect(() => {
    if (!column) return undefined;
    const observer = new ResizeObserver(() => setLayoutVersion((version) => version + 1));
    observer.observe(column);
    return () => observer.disconnect();
  }, [column]);

  // The paragraphs are runs of verse spans with no element of their own, so the ring is drawn over
  // the current one from its start (its `data-paragraph-start` break) to its last verse's last line.
  // Measured again whenever the text can have rewrapped.
  useLayoutEffect(() => {
    const paragraph = paragraphs[currentParagraphIndex];
    const verseRange = paragraph && 'startVerse' in paragraph ? paragraph : undefined;
    const start = verseRange
      ? column?.querySelector(`[data-paragraph-start="${verseRange.startVerse}"]`)
      : undefined;
    const lastLines = verseRange
      ? column?.querySelector(`[data-verse="${verseRange.endVerse}"]`)?.getClientRects()
      : undefined;
    const lastLine = lastLines?.[lastLines.length - 1];
    const verseLine = column
      ?.querySelector(`[data-verse="${location.verse}"]`)
      ?.getClientRects()[0];
    if (!isCurrentMarked || !column || !start || !lastLine || !verseLine) {
      setCurrentPlace(undefined);
      return;
    }
    const columnBox = column.getBoundingClientRect();
    const startBox = start.getBoundingClientRect();
    const next: CurrentPlace = {
      top: startBox.top - columnBox.top,
      left: startBox.left - columnBox.left,
      width: startBox.width,
      height: lastLine.bottom - startBox.top,
      verseTop: verseLine.top - columnBox.top,
    };
    setCurrentPlace((previous) =>
      previous &&
      previous.top === next.top &&
      previous.left === next.left &&
      previous.width === next.width &&
      previous.height === next.height &&
      previous.verseTop === next.verseTop
        ? previous
        : next,
    );
  }, [
    column,
    isCurrentMarked,
    currentParagraphIndex,
    location.verse,
    verses,
    textDecorations,
    highlight,
    styles.paragraphMarkers,
    layoutVersion,
    paragraphs,
  ]);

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

  const book = bookInfo(location.book);
  if (!book)
    return (
      <div className="tw:flex tw:flex-1 tw:items-center tw:justify-center tw:p-6 tw:text-sm tw:text-muted-foreground">
        {STRINGS.onlyGenesis}
      </div>
    );
  const isDrafted = isDraftShown;
  const chapterVerses = otherDraftVerses ?? verses;
  /** A verse of the draft, a direct child of the chapter's element, with its focus annotation. */
  const renderVerseSpan = (text: string, verse: number, paragraphMarker: string) => {
    if (otherDraft)
      return (
        // A verse is plain text in the editor; clicking it is clicking into the text.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <span
          key={verse}
          data-verse={verse}
          onClick={() => followVerse(verse)}
          className={poetryIndentClassName(paragraphMarker)}
        >
          {verse > 1 && (
            <sup className="tw:me-0.5 tw:text-xs tw:text-muted-foreground">{verse}</sup>
          )}
          <EditableVerseText
            isEditable={isEditable}
            onCommit={(typed) => commitVerse(verse, typed)}
          >
            {text}
          </EditableVerseText>{' '}
        </span>
      );
    // A verse dimmed by a highlight or a spotlight shows undimmed under the pointer.
    const hasMatch = !!highlight?.matches.some((match) => match.verse === verse);
    // The editor's current verse is never dimmed or greyed by a highlight.
    const isCurrentVerse = verse === location.verse;
    const isUndimmedOnHover =
      isSpotlightDimmed(verse) || (!!highlight && !hasMatch && !isCurrentVerse);
    // With a match selected (an occurrence or a result clicked), the other verses with matches
    // turn grey, keeping their matches' yellow, and show in full under the pointer.
    const isOtherMatchVerse =
      hasMatch &&
      !!selectedMatch &&
      selectedMatch.verse !== verse &&
      !isCurrentVerse &&
      !isDimmedVerse(verse, focus);
    const isDimmed = isDimmedVerse(verse, focus) || isUndimmedOnHover;
    const isOutsideRange = !isInRange(verse, focus);
    const highlightMarks: VerseMark[] = (highlight?.matches ?? []).flatMap((match) =>
      match.verse === verse && match.text
        ? [{ verse, text: match.text, start: match.start, isEmphasised: match === selectedMatch }]
        : [],
    );
    const marks: readonly VerseMark[] = [
      ...(focus?.marks?.filter((mark) => mark.verse === verse) ?? []),
      ...highlightMarks,
    ];
    // A selected match with no words to mark outlines its whole verse instead.
    const isVerseEmphasised = selectedMatch?.verse === verse && !selectedMatch.text;
    const decorations = decorationsInChapter.filter((decoration) => decoration.verse === verse);
    return (
      <Fragment key={verse}>
        {/* A verse is plain text in the editor; clicking it is clicking into the text. */}
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <span
          data-verse={verse}
          onClick={() => {
            if (focus && (focus.endsOnClick === 'anywhere' || isOutsideRange)) endFocus();
            followVerse(verse);
          }}
          className={`${poetryIndentClassName(paragraphMarker)} ${
            isDimmed
              ? `tw:opacity-50 tw:transition-opacity ${focus?.isUndimmedOnHover || isUndimmedOnHover ? 'tw:hover:opacity-100' : ''}`
              : 'tw:transition-opacity'
          } ${isOtherMatchVerse ? 'tw:text-muted-foreground tw:hover:text-foreground' : ''} ${isVerseEmphasised ? 'tw:rounded-sm tw:outline-2 tw:outline-offset-2 tw:outline-ring' : ''}`}
        >
          {verse > 1 && (
            <sup className="tw:me-0.5 tw:text-xs tw:text-muted-foreground">{verse}</sup>
          )}
          <EditableVerseText
            isEditable={isEditable}
            onCommit={(typed) => commitVerse(verse, typed)}
          >
            {renderVerse(text, marks, decorations)}
          </EditableVerseText>{' '}
        </span>
        {focus?.annotation && !focus.isAnnotationHidden && focus.range.end === verse && (
          <div className="tw:my-3 tw:font-sans tw:text-sm tw:leading-normal">
            {focus.annotation}
          </div>
        )}
      </Fragment>
    );
  };

  const chapter = (
    <div ref={scrollRef} className="tw:flex-1 tw:overflow-auto">
      <div
        ref={setColumn}
        className={`tw:relative tw:mx-auto tw:py-4 tw:font-serif tw:text-base tw:leading-7 ${isDrafted ? 'tw:max-w-[44.5rem] tw:ps-16 tw:pe-16' : 'tw:max-w-[42rem] tw:ps-6 tw:pe-6'}`}
      >
        <h3 className="tw:mb-2 tw:text-center tw:text-lg tw:font-semibold">{book.name}</h3>
        {!isDrafted && (
          <UndraftedChapter
            chapter={location.chapter}
            verseCount={book.verseCounts[location.chapter - 1] ?? 0}
            onVerseClick={followVerse}
          />
        )}
        {isDrafted && (
          <div>
            {paragraphs.map((paragraph, paragraphIndex) => {
              const marker = otherDraft
                ? paragraph.marker
                : (styles.paragraphMarkers[paragraphIndex] ?? paragraph.marker);
              const setMarker = (next: string) => {
                if (!otherDraft) styles.setParagraphMarker(paragraphIndex, next);
              };
              const isCurrent = paragraphIndex === currentParagraphIndex;
              if ('heading' in paragraph)
                return (
                  <div
                    key={`paragraph-${paragraph.marker}-${paragraph.heading}`}
                    className="tw:relative tw:mt-2 tw:mb-1 tw:text-center tw:font-sans tw:font-semibold"
                  >
                    <GutterMarker
                      marker={marker}
                      isCurrent={isCurrent}
                      onMarkerChange={setMarker}
                    />
                    {paragraph.heading}
                  </div>
                );
              const isFirstVerseParagraph = !paragraphs
                .slice(0, paragraphIndex)
                .some((earlier) => 'startVerse' in earlier);
              return (
                <Fragment key={`paragraph-${paragraph.startVerse}`}>
                  {/* The paragraph break: an empty block between the chapter's verse spans, so the
                      verses stay the chapter's own children. It holds the paragraph's gutter marker. */}
                  <div
                    data-paragraph-start={paragraph.startVerse}
                    className={`tw:relative tw:h-0 ${isFirstVerseParagraph ? '' : 'tw:mt-2'}`}
                  >
                    <GutterMarker
                      marker={marker}
                      isCurrent={isCurrent}
                      onMarkerChange={setMarker}
                    />
                  </div>
                  {isFirstVerseParagraph && (
                    <span className="tw:me-1 tw:align-top tw:text-2xl tw:font-bold">
                      {location.chapter}
                    </span>
                  )}
                  {chapterVerses
                    .slice(paragraph.startVerse - 1, paragraph.endVerse)
                    .map((text, offset) =>
                      renderVerseSpan(text, paragraph.startVerse + offset, marker),
                    )}
                </Fragment>
              );
            })}
          </div>
        )}
        {currentPlace && (
          <>
            {/* Only in the plain project text: a highlight's bar means another view holds it. */}
            {!highlight && (
              <div
                aria-hidden
                data-current-paragraph-ring
                className="tw:pointer-events-none tw:absolute tw:rounded-md tw:ring-2 tw:ring-primary"
                style={{
                  top: currentPlace.top - RING_PADDING.block,
                  left: currentPlace.left - RING_PADDING.inline,
                  width: currentPlace.width + 2 * RING_PADDING.inline,
                  height: currentPlace.height + 2 * RING_PADDING.block,
                }}
              />
            )}
            <div
              className="tw:absolute tw:end-1 tw:flex tw:h-7 tw:items-center"
              style={{ top: currentPlace.verseTop }}
            >
              <CharacterStyleControl
                characterMarker={styles.characterMarker}
                onCharacterMarkerChange={styles.setCharacterMarker}
              />
            </div>
          </>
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
 * the Find tab from "Results for", and opens a highlight's list of matches again if it was closed.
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
  const { activateTab, isHighlightPanelClosed, setHighlightPanelClosed } = useCombinedEditor();
  return (
    <Button
      variant="ghost"
      size="sm"
      title={`Open ${tab.label}`}
      className={`tw:h-auto tw:min-h-7 tw:min-w-0 tw:flex-1 tw:justify-start tw:px-2 tw:py-0.5 tw:text-start tw:font-normal tw:whitespace-normal ${className}`}
      onClick={() => {
        activateTab(tab.tabId);
        // A highlight whose list of matches was closed shows it again.
        if (isHighlightPanelClosed) setHighlightPanelClosed(false);
      }}
    >
      {children}
    </Button>
  );
}

/**
 * Previous or Next in a bar at the top of the project editor (or a dialog's header): an outline
 * button with an up or down arrow, whose text hides unless the bar is wide; its tooltip keeps the
 * label. Alt+Up and Alt+Down press it, except while a dialog it is not in is open.
 */
export function BarStepButton({
  direction,
  label,
  isDisabled = false,
  disabledReason,
  onClick,
  look = 'arrow',
}: {
  direction: 'previous' | 'next';
  label: string;
  isDisabled?: boolean;
  /** Why the button is disabled, shown as its tooltip while it is. */
  disabledReason?: string;
  onClick: () => void;
  /** `'chevron'`: a ghost icon-only button with a chevron, as the version history's header has. */
  look?: 'arrow' | 'chevron';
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
    // Capture: a focused dock tab header stops arrow keys from bubbling to the window.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isDisabled, shortcut.key]);

  const tooltip = `${label} (${shortcut.label})`;
  // The bar holds a title and actions too: the label shows only where the bar is wide (56rem).
  const text = <span className="tw:hidden tw:@min-[56rem]:inline">{label}</span>;
  let Icon = direction === 'previous' ? ArrowUp : ArrowDown;
  if (look === 'chevron') Icon = direction === 'previous' ? ChevronUp : ChevronDown;
  return (
    // A disabled button gets no pointer events, so the span carries the tooltip then.
    <span
      ref={ref}
      className="tw:inline-flex tw:shrink-0"
      title={isDisabled ? (disabledReason ?? label) : undefined}
    >
      <Button
        variant={look === 'chevron' ? 'ghost' : 'outline'}
        size={look === 'chevron' ? 'icon' : 'sm'}
        className={look === 'chevron' ? 'tw:h-8 tw:w-7 tw:shrink-0' : 'tw:h-7 tw:shrink-0'}
        aria-label={label}
        aria-keyshortcuts={`Alt+${shortcut.key}`}
        title={tooltip}
        disabled={isDisabled}
        onClick={onClick}
      >
        <Icon />
        {look === 'arrow' && text}
      </Button>
    </span>
  );
}

/**
 * The button at the very start of the editor bar: "Close", a primary text-only button, whatever it
 * ends. A takeover's or a highlight's ends it (and any focus), bringing back the project text; a
 * focus's ends the focus only.
 */
function BarEndButton({ ends }: { ends: 'takeover' | 'highlight' | 'focus' }) {
  const { showProjectText, endFocus } = useCombinedEditor();
  return (
    <Button
      size="sm"
      className="tw:h-7 tw:shrink-0 tw:px-3"
      onClick={ends === 'focus' ? endFocus : showProjectText}
    >
      {STRINGS.close}
    </Button>
  );
}

/** The bar at the top of the project editor: as tall as the side columns' headers, or taller. */
const BAR_CLASS_NAME =
  'tw:@container tw:box-border tw:flex tw:min-h-11 tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:border-primary/40 tw:bg-primary/10 tw:px-3 tw:py-1.5';

/** A `'history'` bar: tinted with the primary colour, its controls wrapping below the title. */
const HISTORY_BAR_CLASS_NAME =
  'tw:@container tw:shrink-0 tw:space-y-1.5 tw:border-b tw:border-primary/40 tw:bg-primary/10 tw:px-3 tw:py-2 tw:text-sm';

/**
 * The paragraph and character styles picked in the gutters, kept while a takeover replaces the
 * text.
 */
function useParagraphStyles(): ParagraphStyles {
  const [paragraphMarkers, setParagraphMarkers] = useState<readonly string[]>(() =>
    DRAFT_GENESIS_1_PARAGRAPHS.map((paragraph) => paragraph.marker),
  );
  const [characterMarker, setCharacterMarker] = useState<string>();
  return useMemo(
    () => ({
      paragraphMarkers,
      setParagraphMarker: (index, marker) =>
        setParagraphMarkers((markers) =>
          markers.map((current, at) => (at === index ? marker : current)),
        ),
      characterMarker,
      setCharacterMarker,
    }),
    [paragraphMarkers, characterMarker],
  );
}

/** A bar's heading: a button to the tab its content came from, or plain text. */
function BarTitle({ bar }: { bar: EditorBar }) {
  if (bar.openTab)
    return (
      <BarTitleButton tab={bar.openTab} className="tw:text-sm tw:font-medium">
        {bar.title}
      </BarTitleButton>
    );
  return <div className="tw:min-w-0 tw:flex-1 tw:text-sm tw:font-medium">{bar.title}</div>;
}

/**
 * A takeover's or highlight's bar (`ends`): the button that ends it, its title, its actions,
 * Previous and Next.
 */
/**
 * Previous and Next occurrence for a highlight that steps through its matches, after the selected
 * match's position. They wrap around, as Find's results do.
 */
function MatchSteps() {
  const { highlight, selectHighlightMatch } = useCombinedEditor();
  const count = highlight?.matches.length ?? 0;
  if (!highlight || count === 0) return undefined;
  const selected = highlight.selectedMatch;
  const step = (by: number) => {
    let next = by > 0 ? 0 : count - 1;
    if (selected !== undefined) next = (selected + by + count) % count;
    selectHighlightMatch(next);
  };
  // With none selected, only how many there are.
  let position = `${count}`;
  if (selected !== undefined)
    position = STRINGS.matchPosition
      .replace('{index}', `${selected + 1}`)
      .replace('{count}', `${count}`);
  return (
    <>
      <span className="tw:hidden tw:shrink-0 tw:text-xs tw:text-muted-foreground tw:tabular-nums tw:@min-[28rem]:inline">
        {position}
      </span>
      <BarStepButton direction="previous" label={STRINGS.previousMatch} onClick={() => step(-1)} />
      <BarStepButton direction="next" label={STRINGS.nextMatch} onClick={() => step(1)} />
    </>
  );
}

function TakeoverBar({ bar, ends }: { bar: EditorBar; ends: 'takeover' | 'highlight' }) {
  const { highlight } = useCombinedEditor();
  if (bar.variant === 'history')
    return (
      <header className={HISTORY_BAR_CLASS_NAME}>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          <BarEndButton ends={ends} />
          {bar.middle}
          <div className="tw:ms-auto tw:flex tw:min-w-0 tw:items-center tw:gap-1">
            {bar.actions}
          </div>
        </div>
        {bar.title}
      </header>
    );
  if (ends === 'highlight' && highlight?.stepsThroughMatches)
    return (
      <div className={BAR_CLASS_NAME}>
        <BarEndButton ends={ends} />
        <BarTitle bar={bar} />
        {bar.actions}
        <MatchSteps />
      </div>
    );
  if (bar.center)
    return (
      <div className={BAR_CLASS_NAME}>
        <BarEndButton ends={ends} />
        <div className="tw:flex tw:min-w-0 tw:flex-1">
          <BarTitle bar={bar} />
        </div>
        <div className="tw:shrink-0">{bar.center}</div>
        <div className="tw:flex tw:flex-1 tw:items-center tw:justify-end tw:gap-2">
          {bar.actions}
          <BarPosition bar={bar} />
          <BarSteps bar={bar} />
        </div>
      </div>
    );
  return (
    <div className={BAR_CLASS_NAME}>
      <BarEndButton ends={ends} />
      <BarTitle bar={bar} />
      {bar.actions}
      <BarPosition bar={bar} />
      <BarSteps bar={bar} />
    </div>
  );
}

/** A bar's position, such as "2 of 30", styled as the occurrence bars' count. */
function BarPosition({ bar }: { bar: EditorBar }) {
  if (bar.position === undefined) return undefined;
  return (
    <span className="tw:hidden tw:shrink-0 tw:text-xs tw:text-muted-foreground tw:tabular-nums tw:@min-[28rem]:inline">
      {bar.position}
    </span>
  );
}

/** A bar's own Previous and Next, when it has them. */
function BarSteps({ bar }: { bar: EditorBar }) {
  return (
    <>
      {bar.previous && (
        <BarStepButton
          direction="previous"
          label={bar.previous.label}
          isDisabled={!bar.previous.onSelect}
          disabledReason={bar.previous.disabledReason}
          onClick={() => bar.previous?.onSelect?.()}
        />
      )}
      {bar.next && (
        <BarStepButton
          direction="next"
          label={bar.next.label}
          isDisabled={!bar.next.onSelect}
          disabledReason={bar.next.disabledReason}
          onClick={() => bar.next?.onSelect?.()}
        />
      )}
    </>
  );
}

/**
 * The project text under a highlight's bar, then the focus's bar, or a takeover in its place under
 * the takeover's bar.
 */
function ProjectTextOrTakeover() {
  const { takeover, highlight, focus, setHighlightPanelSlot } = useCombinedEditor();
  const styles = useParagraphStyles();
  const bar = takeover ?? highlight;
  return (
    <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
      {bar && <TakeoverBar bar={bar} ends={takeover ? 'takeover' : 'highlight'} />}
      {takeover ? (
        <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">{takeover.content}</div>
      ) : (
        <>
          {focus?.toolbar && (
            <div className={BAR_CLASS_NAME}>
              <BarEndButton ends="focus" />
              <div className="tw:flex tw:min-w-0 tw:flex-1 tw:items-center tw:gap-2">
                {focus.toolbar}
              </div>
            </div>
          )}
          {/* The text, and beside it whatever list the highlight's owner shows of its matches. */}
          <div className="tw:flex tw:min-h-0 tw:flex-1">
            <div className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-col">
              <ChapterWithFocus styles={styles} />
            </div>
            <div ref={setHighlightPanelSlot} className="tw:flex tw:shrink-0" />
          </div>
        </>
      )}
    </div>
  );
}
