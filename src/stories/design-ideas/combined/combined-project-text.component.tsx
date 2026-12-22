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
  isRunningInWebView,
  shouldSuppressFocusReturn,
  TooltipProvider,
} from 'platform-bible-react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import {
  Fragment,
  type MouseEvent,
  type ReactNode,
  useCallback,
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
import { NO_MARKERS_TOOLTIP_KEY } from '../../../../extensions/src/platform-scripture-editor/src/character-marker-control/character-marker-control.const';
import { PARAGRAPH_MARKERS, useStructureLock } from '../simple-editor-toolbar.component';
import { useInterfaceMode } from './combined-interface-mode';
import { FootnoteEditorPopover, useFootnotes } from './combined-footnotes';
import {
  bookInfo,
  COMBINED_BOOK,
  COMBINED_CHAPTER,
  DRAFT_GENESIS_1_PARAGRAPHS,
  otherDraftedChapter,
} from './combined-text.data';
import {
  canEditChapter,
  EditableText,
  HELD_SELECTION_STYLE,
  headingEditKey,
  paintHeldSelection,
  selectTextPlace,
  setHeadingText,
  setOtherDraftVerse,
  titleEditKey,
  useCaretHeading,
  useHeadingTexts,
  useOtherDraftVerses,
  useSelectedTextPlace,
} from './combined-chapter-editing';
import {
  HIGHLIGHT_MARK_CLASS_NAME,
  HIGHLIGHT_MARK_EMPHASISED_CLASS_NAME,
} from './combined-highlight-mark';
import { useRole } from './combined-design-options';
import { useDiffClasses } from './combined-diff-style';
import { LIST_STEP_SHORTCUTS, useListStepKeys } from './combined-list-steps';
import {
  type BarTab,
  type EditorActionTarget,
  type EditorBar,
  type EditorFocus,
  type TextDecoration,
  type TextMark,
  highlightInChapter,
  useCombinedEditor,
} from './combined-editor.context';
import { markProjectChanged } from './combined-project-changes';

const STRINGS = {
  previousMatch: 'Previous occurrence',
  nextMatch: 'Next occurrence',
  matchPosition: '{index} of {count}',
  close: 'Close',
  onlyGenesis: 'This sample project has text only in Genesis, Exodus and John.',
  paragraphStyle: (marker: string, styleName: string | undefined) =>
    `Paragraph style: ${marker}${styleName ? ` - ${styleName}` : ''}`,
  readOnlyUndrafted: (chapter: string) =>
    `Read-only: ${chapter} has no draft in this sample project.`,
  readOnlyForRole: (role: 'consultants' | 'observers', chapter: string) =>
    `Read-only: ${role} can’t edit ${chapter}.`,
  readOnlyNotAssigned: (chapter: string) => `Read-only: ${chapter} isn’t assigned to you.`,
};

/** The paragraph-style menu's search placeholder, as the editor's paragraph-style trigger has it. */
const PARAGRAPH_SEARCH_PLACEHOLDER_KEY = '%markerMenu_searchPlaceholder_paragraph%';

const LOCALIZED_STRINGS = getLocalizedStrings([
  ...PARAGRAPH_STYLE_TRIGGER_STRING_KEYS,
  ...CHARACTER_MARKER_CONTROL_STRING_KEYS,
  ...MARKER_MENU_STRING_KEYS,
]);

/** Why a paragraph's marker cannot be changed, as the toolbar's paragraph-style trigger says it. */
const LOCKED_PARAGRAPH_TOOLTIP =
  LOCALIZED_STRINGS['%webView_platformScriptureEditor_paragraphSelection_protectedTooltip%'];

/** The character-style control's strings, with why it is disabled: the cursor is not in the text. */
const CHARACTER_STYLE_STRINGS = {
  ...LOCALIZED_STRINGS,
  [NO_MARKERS_TOOLTIP_KEY]: 'Click in the text to apply a character style',
};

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
  'tw:absolute tw:end-2 tw:top-0 tw:px-1 tw:font-mono tw:text-xs tw:leading-7 tw:whitespace-nowrap tw:select-none tw:data-[state=open]:text-foreground tw:focus-visible:outline-none';

/**
 * A marker's click area, which reads as the button: it takes the hover and open background, and the
 * label's keyboard focus outlines it, inside its edges since the editor clips its start side.
 */
const GUTTER_MARKER_AREA_CLASS_NAME =
  'tw:group tw:absolute tw:end-full tw:top-0 tw:w-screen tw:rounded-sm tw:has-[[data-state=open]]:bg-muted tw:has-focus-visible:outline-2 tw:has-focus-visible:-outline-offset-2 tw:has-focus-visible:outline-ring';

/**
 * The pointer and hover of a marker that opens the menu, for its label and its area; a marker that
 * opens nothing keeps the regular cursor and shows no hover.
 */
const GUTTER_MARKER_ACTIVE_CLASS_NAME = 'tw:cursor-pointer tw:group-hover:text-foreground';
const GUTTER_MARKER_AREA_ACTIVE_CLASS_NAME = 'tw:cursor-pointer tw:hover:bg-muted';
const GUTTER_MARKER_INERT_CLASS_NAME = 'tw:cursor-default';

/** A line of text, the height of a marker's click area before its paragraph is measured. */
const LINE_HEIGHT_PX = 28;
const GUTTER_MARKER_REST_CLASS_NAME = 'tw:font-normal tw:text-[rgba(196,149,106,0.45)]';
const GUTTER_MARKER_CURRENT_CLASS_NAME = 'tw:font-bold tw:text-[#c4956a]';

/**
 * A paragraph's marker in the left gutter at the start of its first line, right-aligned against the
 * text, as the Simple editor draws it; the current paragraph's marker is bold in the full accent.
 * Clicking it opens the paragraph-style menu for that paragraph. Its click area runs from the
 * editor's start edge to the text, down the paragraph's whole height (`height`, in pixels; the
 * height of its container when not given), and shows the button's hover and focus. While the
 * structure is locked (`isLocked`) the marker stays but opens nothing, and its tooltip says why; in
 * a read-only chapter (`isReadOnly`) it opens nothing either. A marker that opens nothing shows the
 * regular cursor and no hover.
 */
function GutterMarker({
  marker,
  isCurrent,
  onMarkerChange,
  height,
  isLocked = false,
  isReadOnly = false,
}: {
  marker: string;
  isCurrent: boolean;
  onMarkerChange: (marker: string) => void;
  height?: number;
  isLocked?: boolean;
  isReadOnly?: boolean;
}) {
  const isInert = isLocked || isReadOnly;
  const [isOpen, setIsOpen] = useState(false);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const areaRef = useRef<HTMLDivElement>(null);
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
  const styleLabel = STRINGS.paragraphStyle(
    marker,
    PARAGRAPH_MARKERS.find((item) => item.marker === marker)?.title,
  );
  const label = isLocked ? `${styleLabel}. ${LOCKED_PARAGRAPH_TOOLTIP}` : styleLabel;
  return (
    <Popover
      open={isOpen && !isInert}
      // A press while locked opens nothing, now or once the structure is unlocked.
      onOpenChange={(open) => setIsOpen(open && !isInert)}
    >
      {/* The label button is the control for the keyboard and assistive technology; the area
          around it only widens the pointer's target. The area overflows the editor's start edge,
          where the scrolling text clips it. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div
        ref={areaRef}
        data-gutter-marker-area
        title={isLocked ? LOCKED_PARAGRAPH_TOOLTIP : label}
        className={`${GUTTER_MARKER_AREA_CLASS_NAME} ${isInert ? GUTTER_MARKER_INERT_CLASS_NAME : GUTTER_MARKER_AREA_ACTIVE_CLASS_NAME}`}
        style={{ height: height ?? '100%' }}
        onClick={() => {
          if (!isInert) setIsOpen((wasOpen) => !wasOpen);
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            data-gutter-marker={marker}
            aria-label={label}
            // Disabled the way the toolbar's paragraph-style trigger is: it stays focusable, so the
            // reason can be read, but opens nothing.
            aria-disabled={isInert || undefined}
            // The area's own click toggles the menu; the trigger already does.
            onClick={(event) => event.stopPropagation()}
            className={`${GUTTER_MARKER_CLASS_NAME} ${isInert ? GUTTER_MARKER_INERT_CLASS_NAME : GUTTER_MARKER_ACTIVE_CLASS_NAME} ${isCurrent ? GUTTER_MARKER_CURRENT_CLASS_NAME : GUTTER_MARKER_REST_CLASS_NAME}`}
          >
            {marker}
          </button>
        </PopoverTrigger>
      </div>
      {/* The editor's paragraph-style menu, as `ParagraphStyleTrigger` opens it. */}
      <PopoverContent
        align="start"
        onInteractOutside={(event) => {
          // A press on the area closes the menu through the area's own click, not as outside.
          if (event.target instanceof Node && areaRef.current?.contains(event.target))
            event.preventDefault();
        }}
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
  const [isOpen, setIsOpen] = useState(false);
  const selected = useSelectedTextPlace(isOpen, true);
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
  // A style applies at the cursor or to selected text: with the cursor outside the text the
  // control has no items, which disables it, and its tooltip says why.
  return (
    // Pressing the control leaves the focus, and so the selection, in the text.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <span className="tw:contents" onMouseDown={(event) => event.preventDefault()}>
      <style>{HELD_SELECTION_STYLE}</style>
      <CharacterMarkerControl
        className="tw:h-7 tw:gap-0.5 tw:px-1 tw:font-sans"
        isLabelHidden
        currentMarker={characterMarker}
        currentMarkerLabel={
          CHARACTER_STYLES.find((style) => style.marker === characterMarker)?.title
        }
        isMixed={false}
        isSyncBlocked={false}
        markerMenuItems={selected ? items : []}
        menuAlign="end"
        menuDirection="ltr"
        // The menu takes the focus, so the selection is painted as selected while it is open and
        // selected again when it closes.
        onOpen={() => {
          setIsOpen(true);
          paintHeldSelection(selected);
        }}
        onClose={() => {
          setIsOpen(false);
          paintHeldSelection(undefined);
          if (!selected || shouldSuppressFocusReturn(document, isRunningInWebView())) return;
          // After the menu has returned the focus to its trigger.
          setTimeout(() => selectTextPlace(selected));
        }}
        localizedStrings={CHARACTER_STYLE_STRINGS}
      />
    </span>
  );
}

/**
 * Where the current paragraph is in the text column, and the top of the current verse's first line,
 * in pixels from the column's top-left corner.
 */
type CurrentPlace = { top: number; left: number; width: number; height: number; verseTop: number };

/**
 * How many screen pixels one of `element`'s CSS pixels takes: less than 1 while the window is
 * scaled down to fit a small canvas. Measured distances are divided by it to place things in the
 * element's own pixels.
 */
function screenScaleOf(element: HTMLElement): number {
  return element.offsetWidth ? element.getBoundingClientRect().width / element.offsetWidth : 1;
}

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

/**
 * A run of words to mark; an emphasised one (a highlight's selected match) is outlined too. With a
 * `replacement` the words are struck through and the replacement inserted after them.
 */
type VerseMark = TextMark & {
  isEmphasised?: boolean;
  replacement?: string;
  /** The highlight's match it marks, when a click on it selects that match. */
  matchIndex?: number;
};

/**
 * Draws a verse with its marks (highlighted) and decorations (an icon button before the anchored
 * words, which get a dashed underline). Marks and decorations may overlap. `diffClasses` style a
 * mark's replacement preview.
 */
function renderVerse(
  text: string,
  marks: readonly VerseMark[],
  decorations: readonly TextDecoration[],
  diffClasses?: { ins: string; del: string },
): ReactNode {
  const markRanges = marks.flatMap((mark) => {
    const range = rangeOf(text, mark);
    return range
      ? [
          {
            ...range,
            isEmphasised: !!mark.isEmphasised,
            replacement: mark.replacement,
            matchIndex: mark.matchIndex,
          },
        ]
      : [];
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
  const pushDecorationsAt = (at: number) =>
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
  breaks.slice(0, -1).forEach((at, index) => {
    const end = breaks[index + 1];
    pushDecorationsAt(at);
    let run: ReactNode = text.slice(at, end);
    if (decorated.some(({ decoration, range }) => decoration.isUnderlined && covers(range, at)))
      run = (
        <span className="tw:underline tw:decoration-muted-foreground tw:decoration-dashed tw:underline-offset-4">
          {run}
        </span>
      );
    const coveringMarks = markRanges.filter((range) => covers(range, at));
    const previewed = diffClasses
      ? coveringMarks.find((range) => range.replacement !== undefined)
      : undefined;
    if (previewed && diffClasses)
      run = (
        <span className="tw:rounded-sm tw:outline-2 tw:outline-offset-1 tw:outline-ring">
          <del className={diffClasses.del}>{run}</del>
          {end === previewed.end && previewed.replacement && (
            // Not part of the verse's text when the verse is edited: it is only a preview.
            <ins contentEditable={false} data-replace-preview className={diffClasses.ins}>
              {previewed.replacement}
            </ins>
          )}
        </span>
      );
    else if (coveringMarks.length > 0) {
      const matchIndex = coveringMarks.find((range) => range.matchIndex !== undefined)?.matchIndex;
      run = (
        <mark
          data-match-index={matchIndex}
          className={`tw:rounded-sm tw:px-0.5 ${matchIndex === undefined ? '' : 'tw:cursor-pointer'} ${
            coveringMarks.some((range) => range.isEmphasised)
              ? `${HIGHLIGHT_MARK_EMPHASISED_CLASS_NAME} tw:outline-2 tw:outline-offset-1 tw:outline-ring`
              : HIGHLIGHT_MARK_CLASS_NAME
          }`}
        >
          {run}
        </mark>
      );
    }
    parts.push(<Fragment key={at}>{run}</Fragment>);
  });
  // A decoration at the verse's end, such as a footnote's caller after its last word.
  pushDecorationsAt(text.length);
  return parts;
}

function isInRange(verse: number, focus: EditorFocus | undefined) {
  return !focus || (verse >= focus.range.start && verse <= focus.range.end);
}

function isDimmedVerse(verse: number, focus: EditorFocus | undefined) {
  return !!focus && focus.isOutsideDimmed !== false && !isInRange(verse, focus);
}

/** The chapter number, as a heading on its own line above the chapter's first paragraph. */
export const CHAPTER_HEADING_CLASS_NAME = 'tw:mb-1 tw:text-2xl tw:leading-9 tw:font-bold';

/**
 * A verse number's colors: the current verse's number in the result highlight (as a match or an
 * occurrence has it), the others muted. Only the colors differ, so selecting a verse moves no
 * text.
 */
export function verseNumberClassName(isCurrent: boolean): string {
  return isCurrent ? `tw:rounded-sm ${HIGHLIGHT_MARK_CLASS_NAME}` : 'tw:text-muted-foreground';
}

/** A Genesis chapter with no draft yet: its verse numbers only, as an undrafted chapter looks. */
function UndraftedChapter({
  chapter,
  verseCount,
  currentVerse,
  onVerseClick,
}: {
  chapter: number;
  verseCount: number;
  currentVerse: number;
  onVerseClick: (verse: number) => void;
}) {
  return (
    <div>
      <div className={CHAPTER_HEADING_CLASS_NAME}>{chapter}</div>
      {Array.from({ length: verseCount }, (_, index) => index + 1).map((verse) => (
        // A verse is plain text in the editor; clicking it is clicking into the text.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <span
          key={verse}
          data-verse={verse}
          className="tw:me-3"
          onClick={() => onVerseClick(verse)}
        >
          <sup className={`tw:text-xs ${verseNumberClassName(verse === currentVerse)}`}>
            {verse}
          </sup>
        </span>
      ))}
    </div>
  );
}

/**
 * The chapter the title bar points at; Genesis 1 is the draft, with the focus applied. Its
 * paragraphs' markers stand in a gutter at the text's start, under the chapter number on a line of
 * its own. The current verse's number is on a pill; unless a focus holds the editor, the paragraph
 * holding the current verse has a primary ring, and the character-style control stands in the
 * gutter at the text's end, level with that verse's first line.
 */
function ChapterWithFocus({ styles }: { styles: ParagraphStyles }) {
  const {
    verses,
    focus,
    highlight: editorHighlight,
    endFocus,
    location,
    textDecorations,
    scrollRequest,
    followVerse,
    navigateToVerse,
    editorActions,
    isVerseSpotlit,
    setVerseText,
    selectHighlightMatch,
  } = useCombinedEditor();
  const role = useRole();
  const diffClasses = useDiffClasses();
  // The toolbar's structure lock (its ⋮ menu's Lock / Unlock structure) also keeps the paragraph
  // markers from being changed here. Power has no lock.
  const structureLock = useStructureLock();
  const isStructureLocked = useInterfaceMode() === 'simple' && !!structureLock?.isLocked;
  // A highlight shows only in the chapter its matches are in: Genesis 1 unless it names another.
  const highlight = highlightInChapter(editorHighlight, location.book, location.chapter);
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
  // The heading holding the insertion point, if one does: the ring goes round it instead.
  const caretHeading = useCaretHeading(column, location.verse);
  // Bumped when the column resizes, to measure the current paragraph's place again.
  const [layoutVersion, setLayoutVersion] = useState(0);
  const isGenesisShown = location.book === COMBINED_BOOK && location.chapter === COMBINED_CHAPTER;
  // Another drafted chapter (Exodus 1, John 1) shows without the bets' marks, decorations and
  // paragraph styles: they belong to Genesis 1.
  const otherDraft = isGenesisShown
    ? undefined
    : otherDraftedChapter(location.book, location.chapter);
  const otherDraftVerses = useOtherDraftVerses(location.book, location.chapter, otherDraft?.verses);
  // Footnotes go in any chapter the user may edit, so their callers show in each drafted chapter.
  const footnoteVerses = otherDraftVerses ?? verses;
  const footnoteVerseText = useCallback(
    (verse: number) => footnoteVerses[verse - 1] ?? '',
    [footnoteVerses],
  );
  const footnoteCallers = useFootnotes(location.book, location.chapter, footnoteVerseText);
  const footnoteCallersIn = (verse: number) =>
    footnoteCallers.filter((caller) => caller.verse === verse);
  // The chapters assigned to the current user take an insertion point; the others are read-only.
  const isEditable = canEditChapter(role, location.book, location.chapter);
  const commitVerse = (verse: number, text: string) => {
    if (otherDraft) {
      if (text !== otherDraftVerses?.[verse - 1])
        setOtherDraftVerse(location.book, location.chapter, verse, text);
    } else if (text !== verses[verse - 1]) setVerseText(verse, text);
  };
  const headingText = useHeadingTexts();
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
    const headingRow = caretHeading
      ? column?.querySelector(`[data-heading-row="${caretHeading}"]`)
      : undefined;
    if (!isCurrentMarked || !column || !verseLine || (!headingRow && (!start || !lastLine))) {
      setCurrentPlace(undefined);
      return;
    }
    const columnBox = column.getBoundingClientRect();
    const box = headingRow?.getBoundingClientRect() ?? start?.getBoundingClientRect();
    const bottom = headingRow ? box?.bottom : lastLine?.bottom;
    if (!box || bottom === undefined) return;
    const scale = screenScaleOf(column);
    const next: CurrentPlace = {
      top: (box.top - columnBox.top) / scale,
      left: (box.left - columnBox.left) / scale,
      width: box.width / scale,
      height: (bottom - box.top) / scale,
      verseTop: (verseLine.top - columnBox.top) / scale,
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
    caretHeading,
  ]);

  // Each verse paragraph's height, by its first verse, from its break to its last verse's last
  // line: the height of its gutter marker's click area. Measured as the ring is.
  const [paragraphHeights, setParagraphHeights] = useState<Record<number, number>>({});
  useLayoutEffect(() => {
    if (!column) return;
    const next: Record<number, number> = {};
    const scale = screenScaleOf(column);
    paragraphs.forEach((paragraph) => {
      if (!('startVerse' in paragraph)) return;
      const start = column.querySelector(`[data-paragraph-start="${paragraph.startVerse}"]`);
      const lastLines = column
        .querySelector(`[data-verse="${paragraph.endVerse}"]`)
        ?.getClientRects();
      const lastLine = lastLines?.[lastLines.length - 1];
      if (start && lastLine)
        next[paragraph.startVerse] = (lastLine.bottom - start.getBoundingClientRect().top) / scale;
    });
    setParagraphHeights((previous) => {
      const keys = Object.keys(next);
      const isSame =
        keys.length === Object.keys(previous).length &&
        keys.every((key) => previous[Number(key)] === next[Number(key)]);
      return isSame ? previous : next;
    });
  }, [column, paragraphs, verses, textDecorations, styles.paragraphMarkers, layoutVersion]);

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
    // Another drafted chapter shows plain, unless a highlight's matches or a focus are in it.
    const isFocusHere =
      !!focus &&
      (focus.place?.book ?? COMBINED_BOOK) === location.book &&
      (focus.place?.chapter ?? COMBINED_CHAPTER) === location.chapter;
    if (otherDraft && !highlight && !isFocusHere)
      return (
        // A verse is plain text in the editor; clicking it is clicking into the text.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <span
          key={verse}
          data-verse={verse}
          onClick={(event) => {
            // A click on another verse goes there as a full navigation; the caret keys moving
            // into it (a click with no pointer) only follow it.
            if (event.detail > 0) navigateToVerse(verse);
            else followVerse(verse);
          }}
          className={poetryIndentClassName(paragraphMarker)}
        >
          <sup className={`tw:me-0.5 tw:text-xs ${verseNumberClassName(verse === location.verse)}`}>
            {verse}
          </sup>
          <EditableText
            isEditable={isEditable}
            editKey={`verse:${verse}`}
            onCommit={(typed) => commitVerse(verse, typed)}
          >
            {renderVerse(text, [], footnoteCallersIn(verse))}
          </EditableText>{' '}
        </span>
      );
    // A verse dimmed by a highlight or a spotlight shows undimmed under the pointer.
    const hasMatch = !!highlight?.matches.some((match) => match.verse === verse);
    // The editor's current verse is never dimmed or greyed by a highlight.
    const isCurrentVerse = verse === location.verse;
    const isUndimmedOnHover =
      isSpotlightDimmed(verse) ||
      (!!highlight &&
        !highlight.isUndimmed &&
        (!highlight.isUndimmedUntilSelected || !!selectedMatch) &&
        !hasMatch &&
        !isCurrentVerse);
    // With a match selected (an occurrence or a result clicked), the other verses with matches
    // turn grey, keeping their matches' yellow, and show in full under the pointer.
    const isOtherMatchVerse =
      hasMatch &&
      !highlight?.isUndimmed &&
      !!selectedMatch &&
      selectedMatch.verse !== verse &&
      !isCurrentVerse &&
      !isDimmedVerse(verse, focus);
    const isDimmed = isDimmedVerse(verse, focus) || isUndimmedOnHover;
    const isOutsideRange = !isInRange(verse, focus);
    const highlightMarks: VerseMark[] = (highlight?.matches ?? []).flatMap((match) =>
      match.verse === verse && match.text
        ? [
            {
              verse,
              text: match.text,
              start: match.start,
              isEmphasised: match === selectedMatch,
              replacement: match === selectedMatch ? match.replacement : undefined,
              matchIndex: editorHighlight?.areMatchesClickable
                ? editorHighlight.matches.indexOf(match)
                : undefined,
            },
          ]
        : [],
    );
    const marks: readonly VerseMark[] = [
      ...(focus?.marks?.filter((mark) => mark.verse === verse) ?? []),
      ...highlightMarks,
    ];
    // A selected match with no words to mark outlines its whole verse instead.
    const isVerseEmphasised = selectedMatch?.verse === verse && !selectedMatch.text;
    // The bets' decorations belong to Genesis 1; footnotes show in any drafted chapter.
    const decorations = [
      ...(otherDraft
        ? []
        : decorationsInChapter.filter((decoration) => decoration.verse === verse)),
      ...footnoteCallersIn(verse),
    ];
    return (
      <Fragment key={verse}>
        {/* A verse is plain text in the editor; clicking it is clicking into the text. */}
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <span
          data-verse={verse}
          onClick={(event) => {
            // A click on a clickable match's words selects that match, unless words are selected.
            const matchWords =
              event.target instanceof Element
                ? event.target.closest<HTMLElement>('[data-match-index]')
                : undefined;
            if (matchWords && event.detail > 0 && document.getSelection()?.isCollapsed) {
              selectHighlightMatch(Number(matchWords.dataset.matchIndex));
              return;
            }
            // A click on another verse goes there as a full navigation; the caret keys moving
            // into it (a click with no pointer) only follow it.
            if (event.detail > 0 && verse !== location.verse) {
              navigateToVerse(verse);
              return;
            }
            if (focus && (focus.endsOnClick === 'anywhere' || isOutsideRange)) endFocus();
            followVerse(verse);
          }}
          className={`${poetryIndentClassName(paragraphMarker)} ${
            isDimmed
              ? `tw:opacity-50 tw:transition-opacity ${focus?.isUndimmedOnHover || isUndimmedOnHover ? 'tw:hover:opacity-100' : ''}`
              : 'tw:transition-opacity'
          } ${isOtherMatchVerse ? 'tw:text-muted-foreground tw:hover:text-foreground' : ''} ${isVerseEmphasised ? 'tw:rounded-sm tw:outline-2 tw:outline-offset-2 tw:outline-ring' : ''}`}
        >
          <sup className={`tw:me-0.5 tw:text-xs ${verseNumberClassName(verse === location.verse)}`}>
            {verse}
          </sup>
          <EditableText
            isEditable={isEditable}
            editKey={`verse:${verse}`}
            onCommit={(typed) => commitVerse(verse, typed)}
          >
            {renderVerse(text, marks, decorations, diffClasses)}
          </EditableText>{' '}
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
    // Biblical terms' Add rendering takes words selected in a verse of the project text.
    <div ref={scrollRef} data-project-text className="tw:flex-1 tw:overflow-auto">
      <div
        ref={setColumn}
        className={`tw:relative tw:mx-auto tw:py-4 tw:font-serif tw:text-base tw:leading-7 ${isDrafted ? 'tw:max-w-[44.5rem] tw:ps-16 tw:pe-16' : 'tw:max-w-[42rem] tw:ps-6 tw:pe-6'}`}
      >
        <h3 data-heading-row="title" className="tw:mb-2 tw:text-center tw:text-lg tw:font-semibold">
          <EditableText
            isEditable={isEditable && isDrafted}
            editKey="title"
            onCommit={(typed) => setHeadingText(titleEditKey(location.book), typed)}
          >
            {headingText(titleEditKey(location.book), book.name)}
          </EditableText>
        </h3>
        {!isDrafted && (
          <UndraftedChapter
            chapter={location.chapter}
            verseCount={book.verseCounts[location.chapter - 1] ?? 0}
            currentVerse={location.verse}
            onVerseClick={navigateToVerse}
          />
        )}
        {isDrafted && (
          <div>
            <div data-chapter-heading className={CHAPTER_HEADING_CLASS_NAME}>
              {location.chapter}
            </div>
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
                    data-heading-row={`heading:${paragraphIndex}`}
                    className="tw:relative tw:mt-2 tw:mb-1 tw:text-center tw:font-sans tw:font-semibold"
                  >
                    <GutterMarker
                      marker={marker}
                      isCurrent={isCurrent}
                      onMarkerChange={setMarker}
                      isLocked={isStructureLocked}
                      isReadOnly={!isEditable}
                    />
                    <EditableText
                      isEditable={isEditable}
                      editKey={`heading:${paragraphIndex}`}
                      onCommit={(typed) =>
                        setHeadingText(
                          headingEditKey(location.book, location.chapter, paragraphIndex),
                          typed,
                        )
                      }
                    >
                      {headingText(
                        headingEditKey(location.book, location.chapter, paragraphIndex),
                        paragraph.heading,
                      )}
                    </EditableText>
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
                      isLocked={isStructureLocked}
                      isReadOnly={!isEditable}
                      height={paragraphHeights[paragraph.startVerse] ?? LINE_HEIGHT_PX}
                    />
                  </div>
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
            {/* Only in the plain text of a chapter the user can edit: a highlight's bar means
                another view holds the text, and a read-only chapter has no insertion point. */}
            {!editorHighlight && isEditable && (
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
              {/* Not offered at all while the structure is locked. */}
              {!isStructureLocked && (
                <CharacterStyleControl
                  characterMarker={styles.characterMarker}
                  onCharacterMarkerChange={styles.setCharacterMarker}
                />
              )}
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
 * A bar title of the form "Label: emphasized", styled as the Dictionary bar's: the label regular,
 * what it names semibold. Where the bar is narrow, the emphasized part wraps to a second line, as
 * the Dictionary title's parts do.
 */
export function BarLabelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="tw:flex tw:min-w-0 tw:flex-wrap tw:items-baseline tw:gap-x-1.5">
      <span className="tw:font-normal">{label}</span>
      <span className="tw:font-semibold tw:whitespace-nowrap">{children}</span>
    </span>
  );
}

/**
 * Previous or Next in a bar at the top of the project editor (or a dialog's header): an outline
 * button with an up or down arrow, whose text hides unless the bar is wide; its tooltip keeps the
 * label. With `list`, it steps that tool tab's list, and Alt+↑ and Alt+↓ press it (see
 * `combined-list-steps.ts`); without, it steps something else and has no shortcut.
 */
export function BarStepButton({
  direction,
  label,
  isDisabled = false,
  disabledReason,
  onClick,
  look = 'arrow',
  list,
  labelClassName = 'tw:hidden tw:@min-[56rem]:inline',
}: {
  direction: 'previous' | 'next';
  label: string;
  isDisabled?: boolean;
  /** Why the button is disabled, shown as its tooltip while it is. */
  disabledReason?: string;
  onClick: () => void;
  /** `'chevron'`: a ghost icon-only button with a chevron, as the version history's header has. */
  look?: 'arrow' | 'chevron';
  /** The id of the tool tab whose list the button steps, if it steps one. */
  list?: string;
  /** When its text shows: by default only where the bar is wide (56rem). */
  labelClassName?: string;
}) {
  useListStepKeys();
  const shortcut = list ? LIST_STEP_SHORTCUTS[direction] : undefined;
  const tooltip = shortcut ? `${label} (${shortcut.label})` : label;
  const text = <span className={labelClassName}>{label}</span>;
  let Icon = direction === 'previous' ? ArrowUp : ArrowDown;
  if (look === 'chevron') Icon = direction === 'previous' ? ChevronUp : ChevronDown;
  return (
    // A disabled button gets no pointer events, so the span carries the tooltip then.
    <span
      className="tw:inline-flex tw:shrink-0"
      title={isDisabled ? (disabledReason ?? label) : undefined}
    >
      <Button
        variant={look === 'chevron' ? 'ghost' : 'outline'}
        size={look === 'chevron' ? 'icon' : 'sm'}
        className={look === 'chevron' ? 'tw:h-8 tw:w-7 tw:shrink-0' : 'tw:h-7 tw:shrink-0'}
        aria-label={label}
        aria-keyshortcuts={shortcut?.keys}
        data-steps-list={list}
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

/**
 * The bar at the top of the project editor: 42px with its primary bottom border, the height of the
 * editor toolbar it replaces and of the side columns' tab bars, so the lines meet; taller only when
 * it wraps. Every such bar carries `data-tool-header`, which the panel colours option restyles.
 */
const BAR_CLASS_NAME =
  'tw:@container tw:box-border tw:flex tw:min-h-[42px] tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:border-primary/40 tw:bg-primary/10 tw:px-3 tw:py-1';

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
      setParagraphMarker: (index, marker) => {
        setParagraphMarkers((markers) =>
          markers.map((current, at) => (at === index ? marker : current)),
        );
        markProjectChanged();
      },
      characterMarker,
      setCharacterMarker: (marker) => {
        setCharacterMarker(marker);
        markProjectChanged();
      },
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
function MatchSteps({ stepLabelClassName }: { stepLabelClassName?: string }) {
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
      <BarStepButton
        direction="previous"
        label={STRINGS.previousMatch}
        onClick={() => step(-1)}
        labelClassName={stepLabelClassName}
      />
      <BarStepButton
        direction="next"
        label={STRINGS.nextMatch}
        onClick={() => step(1)}
        labelClassName={stepLabelClassName}
      />
    </>
  );
}

/** The labels of a {@link WrappingMatchStepsBar}'s Previous and Next, which it shows or hides. */
const WRAPPING_BAR_STEP_LABEL_CLASS_NAME = 'tw:hidden tw:group-data-[step-labels=shown]/bar:inline';

/**
 * The width an element takes on one line: a copy of it laid out beside it (out of sight, outside
 * its own subtree) with nothing in it wrapping, and each set of its bar labels (`labels`, by a
 * class they carry) shown or hidden.
 */
function oneLineWidth(
  element: HTMLElement,
  labels: readonly { selector: string; isShown: boolean }[] = [],
): number {
  const copy = element.cloneNode(true);
  const host = element.parentElement?.parentElement;
  if (!(copy instanceof HTMLElement) || !host) return element.getBoundingClientRect().width;
  [copy, ...copy.querySelectorAll<HTMLElement>('*')].forEach((part) => {
    part.style.whiteSpace = 'nowrap';
    part.style.flexWrap = 'nowrap';
  });
  labels.forEach(({ selector, isShown }) =>
    copy.querySelectorAll<HTMLElement>(selector).forEach((label) => {
      label.style.display = isShown ? 'inline' : 'none';
    }),
  );
  Object.assign(copy.style, {
    position: 'absolute',
    visibility: 'hidden',
    width: 'max-content',
    left: '0',
    top: '0',
  });
  host.appendChild(copy);
  const { width } = copy.getBoundingClientRect();
  copy.remove();
  return width;
}

/**
 * How a {@link WrappingMatchStepsBar} lays out: its rows, and how many of its label tiers show, in
 * order: the first action's, the second action's, the other actions', then Previous and Next's.
 */
type WrappingBarLayout = { isWrapped: boolean; shownLabelTiers: 0 | 1 | 2 | 3 | 4 };

/**
 * The label of a {@link WrappingMatchStepsBar}'s first action, such as Biblical terms' Edit: it
 * shows whenever there is room for it, before any other label.
 */
export const WRAPPING_BAR_FIRST_ACTION_LABEL_CLASS_NAME =
  'tw:hidden tw:group-data-[first-action-label=shown]/bar:inline';
/** The label of a {@link WrappingMatchStepsBar}'s second action: next after the first's. */
export const WRAPPING_BAR_SECOND_ACTION_LABEL_CLASS_NAME =
  'tw:hidden tw:group-data-[second-action-label=shown]/bar:inline';
/** The labels of a {@link WrappingMatchStepsBar}'s other actions, after the second's. */
export const WRAPPING_BAR_ACTION_LABEL_CLASS_NAME =
  'tw:hidden tw:group-data-[action-labels=shown]/bar:inline';

/**
 * A bar stepping through its matches that gives its title the room to show on one line. Its labels
 * give way in tiers as it narrows: Previous and Next's first, then the other actions', then the
 * second action's, the first action's last. It keeps one row while every tier that fits there can
 * show, down to icon-only; then the actions move to a second row (under Previous and Next, at the
 * bar's end), which shows as many action tiers as fit, with Previous and Next keeping their labels
 * where the first row has room and every action's label shows. Each layout's widths are measured
 * from copies of the parts, never from the layout shown, so the bar does not flip between layouts
 * at a boundary. The actions' labels carry {@link WRAPPING_BAR_FIRST_ACTION_LABEL_CLASS_NAME},
 * {@link WRAPPING_BAR_SECOND_ACTION_LABEL_CLASS_NAME} and
 * {@link WRAPPING_BAR_ACTION_LABEL_CLASS_NAME}.
 */
function WrappingMatchStepsBar({ bar, ends }: { bar: EditorBar; ends: 'highlight' }) {
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const barRef = useRef<HTMLDivElement>(null);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const actionsRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<WrappingBarLayout>({ isWrapped: false, shownLabelTiers: 4 });
  useLayoutEffect(() => {
    const element = barRef.current;
    const actions = actionsRef.current;
    if (!element || !actions) return undefined;
    const actionTiers = [
      '[class*="first-action-label=shown"]',
      '[class*="second-action-label=shown"]',
      '[class*="action-labels=shown"]',
    ];
    const stepLabels = '[class*="step-labels=shown"]';
    const measure = () => {
      const style = getComputedStyle(element);
      const gap = parseFloat(style.columnGap) || 0;
      const room =
        element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 0.5;
      const parts = [...element.children].filter(
        (child): child is HTMLElement =>
          child instanceof HTMLElement && child !== actions && child.getClientRects().length > 0,
      );
      const title = actions.previousElementSibling;
      const steps = parts.filter((part) => part.querySelector(stepLabels));
      const fixed = parts
        .filter((part) => part !== title && !steps.includes(part))
        .reduce((sum, part) => sum + part.getBoundingClientRect().width, 0);
      const titleWidth = title instanceof HTMLElement ? oneLineWidth(title) : 0;
      const stepsWidth = (isShown: boolean) =>
        steps.reduce(
          (sum, part) => sum + oneLineWidth(part, [{ selector: stepLabels, isShown }]),
          0,
        );
      const hasActions = actions.children.length > 0;
      /** The actions' width with their first `tiers` label tiers shown. */
      const actionsWidth = (tiers: number) =>
        hasActions
          ? oneLineWidth(
              actions,
              actionTiers.map((selector, index) => ({ selector, isShown: index < tiers })),
            )
          : 0;
      const firstRow = (stepLabelsShown: boolean) =>
        fixed + (title ? titleWidth : 0) + stepsWidth(stepLabelsShown) + (parts.length - 1) * gap;
      /** One row's width with the first `tiers` label tiers shown (the fourth is the steps'). */
      const oneRow = (tiers: number) =>
        firstRow(tiers > actionTiers.length) +
        (hasActions ? actionsWidth(Math.min(tiers, actionTiers.length)) + gap : 0);
      const tierCounts = [4, 3, 2, 1, 0] as const;
      const oneRowTiers = tierCounts.find((tiers) => oneRow(tiers) <= room);
      let next: WrappingBarLayout;
      if (oneRowTiers !== undefined) next = { isWrapped: false, shownLabelTiers: oneRowTiers };
      else {
        const actionRowTiers =
          ([3, 2, 1, 0] as const).find((tiers) => actionsWidth(tiers) <= room) ?? 0;
        next = {
          isWrapped: true,
          shownLabelTiers: actionRowTiers === 3 && firstRow(true) <= room ? 4 : actionRowTiers,
        };
      }
      setLayout((current) =>
        current.isWrapped === next.isWrapped && current.shownLabelTiers === next.shownLabelTiers
          ? current
          : next,
      );
    };
    // The bar's width, and each part's: a font arriving or a count changing changes what each
    // layout needs. Parts already watched are not watched twice.
    const resizeObserver = new ResizeObserver(measure);
    const watch = () =>
      [element, ...element.children, ...actions.children].forEach((part) =>
        resizeObserver.observe(part),
      );
    watch();
    measure();
    // A new term or its count changes the parts.
    const mutationObserver = new MutationObserver(() => {
      watch();
      measure();
    });
    mutationObserver.observe(element, { childList: true, characterData: true, subtree: true });
    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, []);
  const { isWrapped, shownLabelTiers } = layout;
  const tierState = (tier: number) => (shownLabelTiers >= tier ? 'shown' : 'hidden');
  return (
    <div
      ref={barRef}
      data-first-action-label={tierState(1)}
      data-second-action-label={tierState(2)}
      data-action-labels={tierState(3)}
      data-step-labels={tierState(4)}
      data-tool-header=""
      className={`tw:group/bar ${BAR_CLASS_NAME} ${isWrapped ? 'tw:flex-wrap' : ''}`}
    >
      <BarEndButton ends={ends} />
      <BarTitle bar={bar} />
      <div
        ref={actionsRef}
        className={`tw:flex tw:items-center tw:gap-2 ${isWrapped ? 'tw:order-last tw:basis-full tw:justify-end' : 'tw:shrink-0'}`}
      >
        {bar.actions}
      </div>
      <MatchSteps stepLabelClassName={WRAPPING_BAR_STEP_LABEL_CLASS_NAME} />
    </div>
  );
}

function TakeoverBar({ bar, ends }: { bar: EditorBar; ends: 'takeover' | 'highlight' }) {
  const { highlight } = useCombinedEditor();
  if (bar.variant === 'history')
    return (
      <header data-tool-header="" className={HISTORY_BAR_CLASS_NAME}>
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
  if (ends === 'highlight' && highlight?.stepsThroughMatches && bar.areActionsWrapped)
    return <WrappingMatchStepsBar bar={bar} ends={ends} />;
  if (ends === 'highlight' && highlight?.stepsThroughMatches)
    return (
      <div data-tool-header="" className={BAR_CLASS_NAME}>
        <BarEndButton ends={ends} />
        <BarTitle bar={bar} />
        {bar.actions}
        <MatchSteps />
      </div>
    );
  if (bar.center)
    return (
      <div data-tool-header="" className={BAR_CLASS_NAME}>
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
    <div data-tool-header="" className={BAR_CLASS_NAME}>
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
          list={bar.openTab?.tabId}
        />
      )}
      {bar.next && (
        <BarStepButton
          direction="next"
          label={bar.next.label}
          isDisabled={!bar.next.onSelect}
          disabledReason={bar.next.disabledReason}
          onClick={() => bar.next?.onSelect?.()}
          list={bar.openTab?.tabId}
        />
      )}
    </>
  );
}

/**
 * A one-line notice above the text of a chapter the user cannot edit, saying why: their role, the
 * chapter not being assigned to them, or no draft to edit. Nothing for a chapter they can edit, or
 * for a book the sample has no text in.
 */
function ReadOnlyBanner() {
  const { location } = useCombinedEditor();
  const role = useRole();
  const book = bookInfo(location.book);
  if (!book || canEditChapter(role, location.book, location.chapter)) return undefined;
  const chapter = `${book.name} ${location.chapter}`;
  const isDrafted =
    (location.book === COMBINED_BOOK && location.chapter === COMBINED_CHAPTER) ||
    !!otherDraftedChapter(location.book, location.chapter);
  let message: string;
  if (role === 'observer' || role === 'consultant')
    message = STRINGS.readOnlyForRole(role === 'observer' ? 'observers' : 'consultants', chapter);
  else if (!isDrafted) message = STRINGS.readOnlyUndrafted(chapter);
  else message = STRINGS.readOnlyNotAssigned(chapter);
  return (
    <div
      role="status"
      data-read-only-banner
      className="tw:flex tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:bg-muted/40 tw:px-3 tw:py-1 tw:text-xs tw:text-muted-foreground"
    >
      <Lock aria-hidden className="tw:size-3.5 tw:shrink-0" />
      <span className="tw:truncate">{message}</span>
    </div>
  );
}

/**
 * The project text under a highlight's bar, then the focus's bar and the read-only notice, or a
 * takeover in its place under the takeover's bar.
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
            <div data-tool-header="" className={BAR_CLASS_NAME}>
              <BarEndButton ends="focus" />
              <div className="tw:flex tw:min-w-0 tw:flex-1 tw:items-center tw:gap-2">
                {focus.toolbar}
              </div>
            </div>
          )}
          <ReadOnlyBanner />
          <FootnoteEditorPopover />
          {/* The text, and beside it whatever list the highlight's owner shows of its matches; the
              row contains the list when the list expands over the text. */}
          <div className="tw:relative tw:flex tw:min-h-0 tw:flex-1">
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
