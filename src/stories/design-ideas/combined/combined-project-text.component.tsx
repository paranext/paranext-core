/**
 * The combined design's project text: Simple's middle column under its editor toolbar. It shows the
 * draft chapter, dimmed around an {@link EditorFocus}, and a bet's {@link EditorTakeover} in its
 * place or, as a drawer, over its end.
 */
import {
  Button,
  MARKER_MENU_STRING_KEYS,
  type MarkerMenuItem,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  TooltipProvider,
} from 'platform-bible-react';
import { ArrowDown, ArrowLeft, ArrowUp, X } from 'lucide-react';
import {
  Fragment,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getLocalizedStrings } from '../../../../.storybook/localization.utils';
import {
  ParagraphStyleTrigger,
  PARAGRAPH_STYLE_TRIGGER_STRING_KEYS,
} from '../../../../extensions/src/platform-scripture-editor/src/paragraph-style-trigger.component';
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
} from './combined-text.data';
import {
  type BarTab,
  type EditorActionTarget,
  type EditorFocus,
  type EditorTakeover,
  type TextDecoration,
  type TextMark,
  useCombinedEditor,
} from './combined-editor.context';

const STRINGS = {
  backToText: 'Back to text',
  close: 'Close',
  resizeDrawer: 'Drag to resize',
  onlyGenesis: 'This sample project has text only in Genesis and Exodus.',
  styleMenu: 'Styles',
};

const LOCALIZED_STRINGS = getLocalizedStrings([
  ...PARAGRAPH_STYLE_TRIGGER_STRING_KEYS,
  ...CHARACTER_MARKER_CONTROL_STRING_KEYS,
  ...MARKER_MENU_STRING_KEYS,
]);

/** The character styles the floating style menu offers, as the editor's character-marker menu. */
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
  /** The character style picked in the floating menu. Picking one changes no text. */
  characterMarker: string | undefined;
  setCharacterMarker: (marker: string | undefined) => void;
};

/**
 * The paragraph-style colors of the Simple editor's gutter (`_usj-nodes.scss`,
 * `.psc-gutter-markers`).
 */
const GUTTER_MARKER_CLASS_NAME =
  'tw:pointer-events-none tw:absolute tw:end-full tw:top-0 tw:me-3 tw:font-mono tw:text-xs tw:leading-7 tw:whitespace-nowrap tw:select-none';
const GUTTER_MARKER_REST_CLASS_NAME = 'tw:font-normal tw:text-[rgba(196,149,106,0.45)]';
const GUTTER_MARKER_CURRENT_CLASS_NAME = 'tw:font-bold tw:text-[#c4956a]';

/**
 * A paragraph's marker in the gutter at the start of its first line, right-aligned against the
 * text, as the Simple editor draws it. The current paragraph's marker is bold in the full accent.
 */
function GutterMarker({ marker, isCurrent }: { marker: string; isCurrent: boolean }) {
  return (
    <span
      aria-hidden
      data-gutter-marker={marker}
      className={`${GUTTER_MARKER_CLASS_NAME} ${isCurrent ? GUTTER_MARKER_CURRENT_CLASS_NAME : GUTTER_MARKER_REST_CLASS_NAME}`}
    >
      {marker}
    </span>
  );
}

/** Extra start indent for a poetry paragraph's verses, by marker. */
function poetryIndentClassName(marker: string) {
  if (marker === 'q1') return 'tw:block tw:ps-6';
  if (marker === 'q2') return 'tw:block tw:ps-12';
  return '';
}

/**
 * The small toolbar over the current verse: the paragraph style of the paragraph it is in, and the
 * character style, as the editor's paragraph-style trigger and character-marker control.
 */
function FloatingStyleMenu({
  marker,
  onParagraphMarkerChange,
  characterMarker,
  onCharacterMarkerChange,
}: {
  marker: string;
  onParagraphMarkerChange: (marker: string) => void;
  characterMarker: string | undefined;
  onCharacterMarkerChange: (marker: string | undefined) => void;
}) {
  const [isParagraphMenuOpen, setIsParagraphMenuOpen] = useState(false);
  const paragraphItems = useMemo<MarkerMenuItem[]>(
    () =>
      PARAGRAPH_MARKERS.map((item) => ({
        ...item,
        action: () => item.marker && onParagraphMarkerChange(item.marker),
      })),
    [onParagraphMarkerChange],
  );
  const characterItems = useMemo<MarkerMenuItem[]>(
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
  const styleName = PARAGRAPH_MARKERS.find((item) => item.marker === marker)?.title;
  return (
    <div
      role="toolbar"
      aria-label={STRINGS.styleMenu}
      className="tw:flex tw:items-center tw:gap-1 tw:rounded-md tw:border tw:bg-popover tw:p-0.5 tw:font-sans tw:text-sm tw:leading-normal tw:shadow-md"
    >
      <ParagraphStyleTrigger
        blockMarker={marker}
        styleName={styleName}
        isStructureProtected={false}
        markerMenuItems={paragraphItems}
        localizedStrings={LOCALIZED_STRINGS}
        isMenuOpen={isParagraphMenuOpen}
        onMenuOpenChange={setIsParagraphMenuOpen}
        onReturnFocusToEditor={() => {}}
      />
      <CharacterMarkerControl
        className="tw:h-8"
        currentMarker={characterMarker}
        currentMarkerLabel={
          CHARACTER_STYLES.find((style) => style.marker === characterMarker)?.title
        }
        isMixed={false}
        isSyncBlocked={false}
        markerMenuItems={characterItems}
        menuDirection="ltr"
        onOpen={() => {}}
        onClose={() => {}}
        localizedStrings={LOCALIZED_STRINGS}
      />
    </div>
  );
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

/**
 * The chapter the title bar points at; Genesis 1 is the draft, with the focus applied. Its
 * paragraphs' markers stand in a gutter at the text's start, and while nothing holds the editor a
 * style menu floats above the current verse.
 */
function ChapterWithFocus({ styles }: { styles: ParagraphStyles }) {
  const {
    verses,
    focus,
    endFocus,
    location,
    textDecorations,
    scrollRequest,
    followVerse,
    editorActions,
    isVerseSpotlit,
  } = useCombinedEditor();
  // A spotlight on the current verse dims the others, the way a focus does, while no focus holds
  // the editor (a drawer over the text does not count); a dimmed verse shows undimmed under the
  // pointer, and clicking it moves there.
  const isSpotlightDimmed = (verse: number) => isVerseSpotlit && !focus && verse !== location.verse;
  const actions = Object.values(editorActions).flat();
  const actionTargetRef = useRef<EditorActionTarget | undefined>(undefined);
  const decorationsInChapter = Object.values(textDecorations)
    .flat()
    .filter((decoration) => decoration.chapter === location.chapter);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const scrollRef = useRef<HTMLDivElement>(null);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const columnRef = useRef<HTMLDivElement>(null);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const styleMenuRef = useRef<HTMLDivElement>(null);
  const [styleMenuAt, setStyleMenuAt] = useState<{ top: number; left: number }>();
  // Bumped when the column resizes, to measure the style menu's place again.
  const [layoutVersion, setLayoutVersion] = useState(0);
  const isDraftShown = location.book === COMBINED_BOOK && location.chapter === COMBINED_CHAPTER;
  const hasStyleMenu = isDraftShown && !focus;
  const currentParagraphIndex = DRAFT_GENESIS_1_PARAGRAPHS.findIndex(
    (paragraph) =>
      'startVerse' in paragraph &&
      location.verse >= paragraph.startVerse &&
      location.verse <= paragraph.endVerse,
  );

  // The text column rewraps as the panel resizes, which moves the current verse's first line.
  useEffect(() => {
    const column = columnRef.current;
    if (!column) return undefined;
    const observer = new ResizeObserver(() => setLayoutVersion((version) => version + 1));
    observer.observe(column);
    return () => observer.disconnect();
  }, [isDraftShown]);

  // The style menu sits just above the current verse's first line, from where that line starts,
  // kept inside the column. Measured again whenever the text can have rewrapped.
  useLayoutEffect(() => {
    const column = columnRef.current;
    const verseElement = column?.querySelector(`[data-verse="${location.verse}"]`);
    const firstLine = verseElement?.getClientRects()[0];
    if (!hasStyleMenu || !column || !firstLine) {
      setStyleMenuAt(undefined);
      return;
    }
    const columnBox = column.getBoundingClientRect();
    const menuWidth = styleMenuRef.current?.offsetWidth ?? 0;
    const top = firstLine.top - columnBox.top;
    const left = Math.max(
      0,
      Math.min(firstLine.left - columnBox.left, columnBox.width - menuWidth),
    );
    setStyleMenuAt((previous) =>
      previous?.top === top && previous.left === left ? previous : { top, left },
    );
  }, [
    hasStyleMenu,
    location.verse,
    verses,
    textDecorations,
    isVerseSpotlit,
    styles.paragraphMarkers,
    styles.characterMarker,
    layoutVersion,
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
  const isDrafted = location.book === COMBINED_BOOK && location.chapter === COMBINED_CHAPTER;
  /** A verse of the draft, a direct child of the chapter's element, with its focus annotation. */
  const renderVerseSpan = (text: string, verse: number, paragraphMarker: string) => {
    const isSpotlightOnly = isSpotlightDimmed(verse);
    const isDimmed = isDimmedVerse(verse, focus) || isSpotlightOnly;
    const isOutsideRange = !isInRange(verse, focus);
    const marks = focus?.marks?.filter((mark) => mark.verse === verse) ?? [];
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
              ? `tw:opacity-50 tw:transition-opacity ${focus?.isUndimmedOnHover || isSpotlightOnly ? 'tw:hover:opacity-100' : ''}`
              : 'tw:transition-opacity'
          }`}
        >
          {verse > 1 && (
            <sup className="tw:me-0.5 tw:text-xs tw:text-muted-foreground">{verse}</sup>
          )}
          {renderVerse(text, marks, decorations)}{' '}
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
        ref={columnRef}
        className={`tw:relative tw:mx-auto tw:max-w-[42rem] tw:py-4 tw:pe-6 tw:font-serif tw:text-base tw:leading-7 ${isDrafted ? 'tw:ps-16' : 'tw:ps-6'}`}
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
            {DRAFT_GENESIS_1_PARAGRAPHS.map((paragraph, paragraphIndex) => {
              const marker = styles.paragraphMarkers[paragraphIndex] ?? paragraph.marker;
              const isCurrent = paragraphIndex === currentParagraphIndex;
              if ('heading' in paragraph)
                return (
                  <div
                    key={`paragraph-${paragraph.marker}-${paragraph.heading}`}
                    className="tw:relative tw:mt-2 tw:mb-1 tw:text-center tw:font-sans tw:font-semibold"
                  >
                    <GutterMarker marker={marker} isCurrent={isCurrent} />
                    {paragraph.heading}
                  </div>
                );
              const isFirstVerseParagraph = !DRAFT_GENESIS_1_PARAGRAPHS.slice(
                0,
                paragraphIndex,
              ).some((earlier) => 'startVerse' in earlier);
              return (
                <Fragment key={`paragraph-${paragraph.startVerse}`}>
                  {/* The paragraph break: an empty block between the chapter's verse spans, so the
                      verses stay the chapter's own children. It holds the paragraph's gutter marker. */}
                  <div
                    data-paragraph-start={paragraph.startVerse}
                    className={`tw:relative tw:h-0 ${isFirstVerseParagraph ? '' : 'tw:mt-2'}`}
                  >
                    <GutterMarker marker={marker} isCurrent={isCurrent} />
                  </div>
                  {isFirstVerseParagraph && (
                    <span className="tw:me-1 tw:align-top tw:text-2xl tw:font-bold">
                      {COMBINED_CHAPTER}
                    </span>
                  )}
                  {verses
                    .slice(paragraph.startVerse - 1, paragraph.endVerse)
                    .map((text, offset) =>
                      renderVerseSpan(text, paragraph.startVerse + offset, marker),
                    )}
                </Fragment>
              );
            })}
          </div>
        )}
        {hasStyleMenu && currentParagraphIndex >= 0 && (
          <div
            ref={styleMenuRef}
            className="tw:absolute tw:z-10 tw:-translate-y-full tw:pb-1"
            style={{
              top: styleMenuAt?.top ?? 0,
              left: styleMenuAt?.left ?? 0,
              visibility: styleMenuAt ? 'visible' : 'hidden',
            }}
          >
            <FloatingStyleMenu
              marker={
                styles.paragraphMarkers[currentParagraphIndex] ??
                DRAFT_GENESIS_1_PARAGRAPHS[currentParagraphIndex].marker
              }
              onParagraphMarkerChange={(marker) =>
                styles.setParagraphMarker(currentParagraphIndex, marker)
              }
              characterMarker={styles.characterMarker}
              onCharacterMarkerChange={styles.setCharacterMarker}
            />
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

/**
 * The button at the very start of the editor bar: "Back to text" in a takeover's bar (covering or
 * drawer), which ends the takeover and any focus; "Close" in a focus's bar, which ends the focus
 * only (a drawer stays). Its text hides when the bar is narrow, leaving the icon.
 */
function BarEndButton({ isCoveringText }: { isCoveringText: boolean }) {
  const { showProjectText, endFocus } = useCombinedEditor();
  const label = isCoveringText ? STRINGS.backToText : STRINGS.close;
  const Icon = isCoveringText ? ArrowLeft : X;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="tw:h-7 tw:shrink-0 tw:gap-1.5 tw:px-2"
      aria-label={label}
      title={label}
      onClick={isCoveringText ? showProjectText : endFocus}
    >
      <Icon className="tw:size-4" />
      <span className="tw:hidden tw:@lg:inline">{label}</span>
    </Button>
  );
}

/** The bar at the top of the project editor: as tall as the side columns' headers, or taller. */
const BAR_CLASS_NAME =
  'tw:@container tw:box-border tw:flex tw:min-h-11 tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:bg-muted/40 tw:px-3 tw:py-1.5';

/** The styles picked in the floating style menu, kept while a takeover replaces the text. */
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

/** A takeover's heading: a button to the tab it came from, or plain text. */
function TakeoverTitle({ takeover }: { takeover: EditorTakeover }) {
  if (takeover.openTab)
    return (
      <BarTitleButton tab={takeover.openTab} className="tw:text-sm tw:font-medium">
        {takeover.title}
      </BarTitleButton>
    );
  return <div className="tw:min-w-0 tw:flex-1 tw:text-sm tw:font-medium">{takeover.title}</div>;
}

/** A takeover's Previous and Next, where it has them. */
function TakeoverSteps({ takeover }: { takeover: EditorTakeover }) {
  return (
    <>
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
    </>
  );
}

/** A takeover's bar: back to the text, its title, its actions, then Previous and Next. */
function TakeoverBar({ takeover }: { takeover: EditorTakeover }) {
  return (
    <div className={BAR_CLASS_NAME}>
      <BarEndButton isCoveringText />
      <TakeoverTitle takeover={takeover} />
      {takeover.actions}
      <TakeoverSteps takeover={takeover} />
    </div>
  );
}

/** A drawer's least width, in pixels, and its greatest, as a share of the text's width. */
const DRAWER_MIN_PX = 240;
const DRAWER_MAX_SHARE = 0.95;
/** A drawer's width when it opens, as a share of the text's width. */
const DRAWER_SHARE = 0.8;
/** A drawer's width while its bet's focus shows in the text beside it, as a share. */
const DRAWER_PEEK_SHARE = 0.4;

function clampDrawerWidth(share: number, containerWidth: number) {
  return Math.min(
    Math.max(share * containerWidth, DRAWER_MIN_PX),
    DRAWER_MAX_SHARE * containerWidth,
  );
}

/** An element's width, kept as it was while the element measures 0 wide (a hidden dock tab). */
function useElementWidth(element: HTMLElement | undefined) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!element) return undefined;
    const update = (next: number) => {
      if (next > 0) setWidth(next);
    };
    update(element.offsetWidth);
    const observer = new ResizeObserver(([entry]) => update(entry?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return width;
}

/**
 * The project text, and over its end a drawer takeover's content: a panel styled as the
 * platform-bible-react drawer (`direction="right"`), positioned in the text's area under the bars.
 * It is not that drawer itself: Vaul opens it as a modal Radix dialog whatever its `modal` setting,
 * which turns off pointer events on the page, hides the rest of it from assistive technology and
 * traps focus, so the uncovered text would not be usable. Its start edge drags to resize it.
 *
 * While the drawer's bet shows a focus, the drawer narrows to its peek width and the text rewraps
 * in the strip beside it, so the verse in context can be read; it widens again when the focus ends.
 * Each width is kept as a share of the text's width, and resizing changes the one showing.
 */
function TextWithDrawer({
  drawer,
  styles,
}: {
  drawer: EditorTakeover | undefined;
  styles: ParagraphStyles;
}) {
  const { focus, showProjectText } = useCombinedEditor();
  const [container, setContainer] = useState<HTMLDivElement>();
  const containerWidth = useElementWidth(container);
  const [share, setShare] = useState(DRAWER_SHARE);
  const [peekShare, setPeekShare] = useState(DRAWER_PEEK_SHARE);
  const isPeeking = !!drawer && focus?.owner === drawer.owner;
  const width = clampDrawerWidth(isPeeking ? peekShare : share, containerWidth);

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!container) return;
    event.preventDefault();
    const grip = event.currentTarget;
    grip.setPointerCapture(event.pointerId);
    const setWidthShare = isPeeking ? setPeekShare : setShare;
    const move = (moveEvent: PointerEvent) => {
      const box = container.getBoundingClientRect();
      if (box.width > 0) setWidthShare((box.right - moveEvent.clientX) / box.width);
    };
    const end = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', end);
      grip.removeEventListener('pointercancel', end);
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  };

  return (
    <div
      // A callback ref: the drawer's width follows this element's, measured once it exists.
      ref={(element) => setContainer(element ?? undefined)}
      className="tw:relative tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:overflow-hidden"
    >
      {/* Isolated, so the text's own layers (the floating style menu) stay under the drawer. */}
      <div
        className="tw:isolate tw:flex tw:min-h-0 tw:flex-1 tw:flex-col"
        style={{ paddingRight: isPeeking ? width : undefined }}
      >
        <ChapterWithFocus styles={styles} />
      </div>
      {drawer && (
        // Escape anywhere in the drawer closes it; the drawer itself takes no input.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <aside
          data-slot="drawer-content"
          // The platform-bible-react drawer's own classes for a right-hand drawer, positioned in
          // this area instead of the window.
          className="tw:absolute tw:inset-y-0 tw:right-0 tw:flex tw:animate-in tw:flex-col tw:rounded-l-xl tw:border-l tw:bg-popover tw:text-sm tw:text-popover-foreground tw:shadow-lg tw:duration-200 tw:slide-in-from-right"
          style={{ width }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            event.preventDefault();
            showProjectText();
          }}
        >
          {/* The drawer's start edge: drag it to resize the drawer. */}
          {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
          <div
            onPointerDown={startResize}
            title={STRINGS.resizeDrawer}
            className="tw:absolute tw:inset-y-0 tw:left-0 tw:z-10 tw:w-2 tw:-translate-x-1 tw:cursor-col-resize tw:hover:bg-ring/30"
          />
          <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto tw:rounded-l-xl">
            {drawer.content}
          </div>
        </aside>
      )}
    </div>
  );
}

/**
 * The project text with a takeover's bar and then the focus's bar over it, a covering takeover in
 * its place, or a drawer takeover's content over its end.
 */
function ProjectTextOrTakeover() {
  const { takeover, focus } = useCombinedEditor();
  const styles = useParagraphStyles();
  const drawer = takeover?.presentation === 'drawer' ? takeover : undefined;
  return (
    <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
      {takeover && <TakeoverBar takeover={takeover} />}
      {takeover && !drawer ? (
        <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">{takeover.content}</div>
      ) : (
        <>
          {focus?.toolbar && (
            <div className={BAR_CLASS_NAME}>
              <BarEndButton isCoveringText={false} />
              <div className="tw:flex tw:min-w-0 tw:flex-1 tw:items-center tw:gap-2">
                {focus.toolbar}
              </div>
            </div>
          )}
          <TextWithDrawer drawer={drawer} styles={styles} />
        </>
      )}
    </div>
  );
}
