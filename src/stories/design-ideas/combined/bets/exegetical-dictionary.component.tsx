/**
 * Column 3's Dictionary tab in the Exegetical research bet: the entry of the word clicked in the
 * Source Language Tools, with the senses this verse uses marked "This verse" and the others dimmed.
 * Clicking a sense highlights its occurrences in the project text and lists them where the
 * Occurrences design option says: in a panel beside the project text, nowhere but the text, over
 * the entry, or in a drawer over it; "All senses" does so for every sense's occurrences, grouped by
 * sense.
 */
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  Separator,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleDashed,
  CircleX,
  EllipsisVertical,
  ListTree,
} from 'lucide-react';
import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  cardSelectionClassName,
  type EditorHighlight,
  type HighlightMatch,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { useOccurrencesPlace } from '../combined-occurrences-place.option';
import { OccurrencesOverList } from '../combined-occurrences-over-list.component';
import { FilterChoice, FilterDropdown } from '../combined-tool-filter-bar';
import { COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import { useDraftedVersesOf } from '../combined-draft-verses';
import {
  type ChapterKey,
  chapterName,
  chapterOccurrences,
  chapterVerseRef,
  entryScript,
  isSameChapter,
  LEXICON,
  sourceChapter,
  sourceVerse,
  wordAt,
  type WordLocation,
} from './exegetical-chapters';
import { HighlightPanel } from '../combined-highlight-panel.component';
import { steppedIndex, useListStepper } from '../combined-list-steps';
import {
  entryWordsInVerse,
  highlightChapter,
  occurrenceCounts,
  OccurrenceList,
  occurrenceRenderings,
  occurrencesCardId,
  occurrencesHighlight,
  type OccurrencesListing,
  OccurrencesHeader,
  OccurrencesTitle,
  parseOccurrencesCardId,
  ScopeToggle,
} from './exegetical-occurrences.component';
import {
  type DrawerRange,
  selectWord,
  setDrawerRange,
  setWordScript,
  useExegeticalState,
  useFollowEditorVerse,
  useWordScript,
  WORD_SCRIPTS,
  type WordScript,
} from './exegetical-store';
import { ITEM_SELECTION_CLASS_NAME, TOGGLE_SELECTION_CLASS_NAME } from '../combined-selection';

const STRINGS = {
  wordsInVerse: (reference: string) => `Words in ${reference}`,
  empty: 'Click a word in the Source Language Tools to see its entry.',
  untagged: (reference: string) =>
    `${reference} has no tagged words in this sample. Genesis 1:1–5, 21 and 26–27, Exodus 1 and John 1 are tagged.`,
  noEntry: (gloss: string) => `(“${gloss}”) is a small word with no dictionary entry.`,
  senses: 'Senses',
  allSenses: 'All senses',
  allSensesTitle: 'Highlight the occurrences of every sense in the project text',
  thisVerse: 'This verse',
  possibleHere: 'Possible here',
  senseTitle: 'Highlight this sense’s occurrences in the project text',
  occurrenceCounts: (chapter: string, inChapter: number, elsewhere: number) =>
    `${inChapter} in ${chapter} · ${elsewhere} elsewhere`,
  sampleNote: 'Sample entries, simplified for this design.',
  viewOptions: 'View options',
  showWordsAs: 'Show words as',
  previousWord: 'Previous word',
  nextWord: 'Next word',
  atFirstWord: 'This is the verse’s first word',
  atLastWord: 'This is the verse’s last word',
  noTaggedWords: 'No tagged words in this verse',
  expandOccurrences: 'Expand the occurrences over the project text, with whole verses',
  collapseOccurrences: 'Collapse the occurrences beside the project text',
  drilledRegion: 'Occurrences of {gloss}',
  renderingsLine: 'Renderings: {renderings}',
  noRenderings: 'Not translated in the draft yet',
  backToEntry: 'Back to the entry',
  drawerScope: 'Verses filter',
  countTooltip: '{translated} of {all} occurrences are translated in the draft',
};

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

/** The drawer's scope dropdown's choices, as the Biblical terms list's scope has them. */
const DRAWER_RANGES: readonly { id: DrawerRange; label: string }[] = [
  { id: 'verse', label: 'Current verse' },
  { id: 'chapter', label: 'Current chapter' },
  { id: 'book', label: 'Current book' },
  { id: 'all', label: 'All books' },
];

/**
 * With the occurrences over the entry (Right column drilldown, Right column drawer): choosing a
 * sense, or All senses, always shows its occurrences, even while they are open already, and brings
 * them back over the entry.
 */
const OverEntryContext = createContext<{ isOverEntry: boolean; showAgain: () => void }>({
  isOverEntry: false,
  showAgain: () => {},
});

/** A verse of a chapter. */
type VerseKey = ChapterKey & { verse: number };

const isSameVerse = (a: VerseKey, b: VerseKey) => isSameChapter(a, b) && a.verse === b.verse;

/**
 * The editor's chapter, its current verse and its draft: a sense's occurrences are highlighted in
 * the chapter the editor shows.
 */
function useEditorChapter() {
  const { location } = useCombinedEditor();
  const { occurrenceScope } = useExegeticalState();
  const { drawerRange } = useExegeticalState();
  const versesOf = useDraftedVersesOf();
  const place = useOccurrencesPlace();
  const { book, chapter, verse } = location;
  // The drawer lists from its own scope: the verse, the chapter, the book or every book.
  const isDrawer = place === 'drawer';
  const drawerScope = drawerRange === 'book' || drawerRange === 'all' ? 'all' : 'chapter';
  const listing: OccurrencesListing = {
    chapter: { book, chapter },
    scope: isDrawer ? drawerScope : occurrenceScope,
    ...(isDrawer && drawerRange === 'book' && { bookOnly: book }),
    ...(isDrawer && drawerRange === 'verse' && { verseOnly: verse }),
    versesOf,
    // Anywhere but the panel, a click on an occurrence in the text selects it.
    areMatchesClickable: place !== 'panel',
  };
  return { chapter: { book, chapter }, here: { book, chapter, verse }, listing, place };
}

/** Keeps arrow keys in the toggle rather than letting the menu move its highlight. */
function keepKeysInGroup(event: KeyboardEvent) {
  if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation();
}

/**
 * "Show words as" Original | Transliteration | Both, as a labelled toggle group for a view options
 * menu. A control, not a menu item: choosing leaves the menu open.
 */
export function WordScriptToggle({
  value,
  onChange,
}: {
  value: WordScript;
  onChange: (script: WordScript) => void;
}) {
  return (
    <>
      <DropdownMenuLabel>{STRINGS.showWordsAs}</DropdownMenuLabel>
      <div className="tw:px-2 tw:py-1">
        <ToggleGroup
          onKeyDown={keepKeysInGroup}
          type="single"
          size="sm"
          variant="outline"
          aria-label={STRINGS.showWordsAs}
          value={value}
          onValueChange={(next) => {
            const choice = WORD_SCRIPTS.find((option) => option.id === next);
            if (choice) onChange(choice.id);
          }}
        >
          {WORD_SCRIPTS.map(({ id, label }) => (
            <ToggleGroupItem
              key={id}
              value={id}
              className={`tw:px-3 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
            >
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </>
  );
}

/** The tab's view options (⋮): Show words as Original | Transliteration | Both. */
function DictionaryViewOptionsMenu() {
  const script = useWordScript();
  return (
    <DropdownMenu>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="tw:size-7 tw:shrink-0"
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
        <WordScriptToggle value={script} onChange={setWordScript} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** How far a word button stays from the row's edge when it is scrolled into view, in pixels. */
const WORD_SCROLL_MARGIN = 8;

/**
 * Scrolls the row sideways so the button shows in full. Scrolls only the row, never the panels
 * around it; a hidden tab has no layout, so this does nothing until the row has a width.
 */
function scrollWordIntoView(row: HTMLElement, button: HTMLElement, behavior: ScrollBehavior) {
  const rowBox = row.getBoundingClientRect();
  if (rowBox.width === 0) return;
  const box = button.getBoundingClientRect();
  if (box.left < rowBox.left + WORD_SCROLL_MARGIN)
    row.scrollBy({ left: box.left - rowBox.left - WORD_SCROLL_MARGIN, behavior });
  else if (box.right > rowBox.right - WORD_SCROLL_MARGIN)
    row.scrollBy({ left: box.right - rowBox.right + WORD_SCROLL_MARGIN, behavior });
}

/** An arrow beside the word row; its span carries the tooltip, which a disabled button shows not. */
function WordStepButton({
  label,
  disabledReason,
  onClick,
  children,
}: {
  label: string;
  disabledReason: string | undefined;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <span className="tw:shrink-0" title={disabledReason ?? label}>
      <Button
        variant="ghost"
        size="icon"
        className="tw:size-7"
        aria-label={label}
        disabled={!!disabledReason}
        onClick={onClick}
      >
        {children}
      </Button>
    </span>
  );
}

/**
 * The verse's words that have an entry, one per entry, in one row that scrolls sideways (its
 * scrollbar hidden: the arrows beside it step through the words). The selected word is kept in view
 * however it changes.
 */
function VerseWords({
  shownVerse,
  selected,
}: {
  /** The editor's current verse. */
  shownVerse: VerseKey;
  /** The word whose entry shows; none of the row's is selected when it is in another verse. */
  selected: WordLocation | undefined;
}) {
  const script = useWordScript();
  const verse = sourceVerse(shownVerse);
  const selectedLemmaId =
    selected && isSameVerse(selected, shownVerse) ? wordAt(selected)?.lemmaId : undefined;
  const firsts = entryWordsInVerse(shownVerse);
  const selectedPosition = selectedLemmaId
    ? firsts.findIndex(({ index }) => verse?.words[index]?.lemmaId === selectedLemmaId)
    : -1;
  const isGreek = sourceChapter(shownVerse)?.language === 'grc';
  const isRtl = script !== 'transliteration' && !isGreek;

  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const rowRef = useRef<HTMLDivElement>(null);
  const selectedButton = () =>
    rowRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? undefined;
  useEffect(() => {
    const row = rowRef.current;
    const button = selectedButton();
    if (row && button) scrollWordIntoView(row, button, 'smooth');
  }, [selectedLemmaId, shownVerse.book, shownVerse.chapter, shownVerse.verse, script]);
  // Hidden case: while the tab is hidden the row has no width, so the scroll above does nothing.
  // The row's size changes when the tab shows again (and when the column is resized), and the
  // selected word is brought into view then.
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return undefined;
    const observer = new ResizeObserver(() => {
      const button = selectedButton();
      if (button) scrollWordIntoView(row, button, 'auto');
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const step = (by: number) => {
    // From a small word without an entry (position -1), Next goes to the first word.
    const target = firsts[selectedPosition + by];
    if (target) selectWord(target);
  };
  const isFirst = selectedPosition <= 0;
  const isLast = selectedPosition === firsts.length - 1;
  let previousDisabledReason = isFirst ? STRINGS.atFirstWord : undefined;
  let nextDisabledReason = isLast ? STRINGS.atLastWord : undefined;
  if (firsts.length === 0) {
    previousDisabledReason = STRINGS.noTaggedWords;
    nextDisabledReason = STRINGS.noTaggedWords;
  }
  const previous = (
    <WordStepButton
      label={STRINGS.previousWord}
      disabledReason={previousDisabledReason}
      onClick={() => step(-1)}
    >
      {isRtl ? <ChevronRight /> : <ChevronLeft />}
    </WordStepButton>
  );
  const next = (
    <WordStepButton
      label={STRINGS.nextWord}
      disabledReason={nextDisabledReason}
      onClick={() => step(1)}
    >
      {isRtl ? <ChevronLeft /> : <ChevronRight />}
    </WordStepButton>
  );
  return (
    <div className="tw:shrink-0 tw:space-y-1.5 tw:border-b tw:px-3 tw:py-2">
      <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
        <div className="tw:text-xs tw:text-muted-foreground">
          {STRINGS.wordsInVerse(chapterVerseRef(shownVerse, shownVerse.verse))}
        </div>
        <DictionaryViewOptionsMenu />
      </div>
      {/* The arrows point the way the words read: in Hebrew, the next word is to the left. */}
      <div className="tw:flex tw:items-center tw:gap-1" dir="ltr">
        {isRtl ? next : previous}
        <div
          ref={rowRef}
          dir={isRtl ? 'rtl' : 'ltr'}
          data-word-row
          className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-nowrap tw:gap-1 tw:overflow-x-auto tw:[scrollbar-width:none] tw:[&::-webkit-scrollbar]:hidden"
        >
          {firsts.length === 0 && (
            <span className="tw:py-1 tw:text-xs tw:text-muted-foreground">
              {STRINGS.noTaggedWords}
            </span>
          )}
          {firsts.map(({ index }) => {
            const lemmaId = verse?.words[index]?.lemmaId;
            if (!lemmaId) return undefined;
            return (
              <Button
                key={lemmaId}
                variant="ghost"
                size="sm"
                title={`${script === 'transliteration' ? LEXICON[lemmaId].lemma : LEXICON[lemmaId].transliteration} — ${LEXICON[lemmaId].senses[0].gloss}`}
                aria-pressed={lemmaId === selectedLemmaId}
                className={`tw:h-auto tw:min-h-7 tw:shrink-0 tw:gap-1.5 tw:px-2 tw:py-0.5 ${lemmaId === selectedLemmaId ? ITEM_SELECTION_CLASS_NAME : ''}`}
                onClick={() => selectWord({ ...shownVerse, index })}
              >
                {script !== 'transliteration' && (
                  <span lang={entryScript(lemmaId).lang} className="tw:font-serif tw:text-base">
                    {LEXICON[lemmaId].lemma}
                  </span>
                )}
                {script !== 'original' && (
                  <span dir="ltr" className="tw:text-xs tw:font-normal tw:italic">
                    {LEXICON[lemmaId].transliteration}
                  </span>
                )}
              </Button>
            );
          })}
        </div>
        {isRtl ? previous : next}
      </div>
    </div>
  );
}

function SenseCard({
  lemmaId,
  sense,
  verse,
  isNumbered,
}: {
  lemmaId: string;
  sense: number;
  /** The editor's current verse. */
  verse: VerseKey;
  isNumbered: boolean;
}) {
  const { highlight, showHighlight, showProjectText } = useCombinedEditor();
  const { chapter, listing, place } = useEditorChapter();
  const { isOverEntry, showAgain } = useContext(OverEntryContext);
  const cardId = occurrencesCardId(lemmaId, sense);
  const selection = useCardSelection('exegetical', cardId);
  const data = LEXICON[lemmaId].senses[sense - 1];
  const occurrences = chapterOccurrences(lemmaId, sense);
  const inChapterCount = occurrences.filter((occurrence) =>
    isSameChapter(occurrence, chapter),
  ).length;
  const isInVerse = occurrences.some((occurrence) => isSameVerse(occurrence, verse));
  // The "possible here" notes are written for Genesis 1's verses.
  const possibleHere =
    isSameChapter(verse, { book: 'GEN', chapter: 1 }) && data.alsoReadIn?.verse === verse.verse
      ? data.alsoReadIn.note
      : undefined;
  const elsewhereCount = occurrences.length - inChapterCount + (data.elsewhere?.length ?? 0);
  return (
    <button
      type="button"
      title={STRINGS.senseTitle}
      aria-pressed={selection === 'active'}
      onClick={() => {
        const isShown = highlight?.owner === 'exegetical' && highlight.cardId === cardId;
        if (isOverEntry) {
          showAgain();
          if (!isShown) showHighlight(occurrencesHighlight(lemmaId, sense, listing));
        } else if (isShown) showProjectText();
        else showHighlight(occurrencesHighlight(lemmaId, sense, listing));
      }}
      className={`tw:w-full tw:rounded-xl tw:border tw:p-3 tw:text-start ${place === 'drawer' ? 'tw:flex tw:items-start tw:gap-2' : 'tw:block'} ${selection === 'active' ? '' : 'tw:hover:bg-muted/50'} ${cardSelectionClassName(selection)}`}
    >
      {place === 'drawer' && <SenseStrip lemmaId={lemmaId} sense={sense} />}
      <div
        className={`${place === 'drawer' ? 'tw:min-w-0 tw:flex-1' : ''} ${isInVerse || possibleHere ? '' : 'tw:opacity-60'}`}
      >
        <div className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-2">
          {isNumbered && <span className="tw:text-sm tw:text-muted-foreground">{sense}.</span>}
          <span className="tw:font-semibold">{data.gloss}</span>
          {isInVerse && <Badge>{STRINGS.thisVerse}</Badge>}
          {possibleHere && <Badge variant="outline">{STRINGS.possibleHere}</Badge>}
        </div>
        {data.definition && <p className="tw:mt-1 tw:text-sm">{data.definition}</p>}
        {possibleHere && (
          <p className="tw:mt-1 tw:text-sm tw:text-muted-foreground tw:italic">{possibleHere}</p>
        )}
        <div className="tw:mt-2 tw:flex tw:flex-wrap tw:items-center tw:gap-1">
          {data.domains?.map((domain) => (
            <Badge key={domain} variant="muted">
              {domain}
            </Badge>
          ))}
          <span className="tw:ms-auto tw:text-xs tw:text-muted-foreground">
            {STRINGS.occurrenceCounts(chapterName(chapter), inChapterCount, elsewhereCount)}
          </span>
        </div>
      </div>
    </button>
  );
}

/**
 * A sense's leading strip with the drawer: whether its listed occurrences are all translated, and
 * how many are, of how many; it stays showing beside the drawer, which counts the same way.
 */
function SenseStrip({ lemmaId, sense }: { lemmaId: string; sense: number }) {
  const { listing } = useEditorChapter();
  const counts = occurrenceCounts(lemmaId, sense, listing);
  const isMissing = counts.translated < counts.all;
  // A sense with no occurrences listed here has nothing translated or missing.
  let statusIcon = <CircleCheck className="tw:mt-px tw:size-3.5 tw:shrink-0 tw:text-green-700" />;
  if (counts.all === 0) statusIcon = <CircleDashed className="tw:mt-px tw:size-3.5 tw:shrink-0" />;
  else if (isMissing) statusIcon = <CircleX className="tw:mt-px tw:size-3.5 tw:shrink-0" />;
  return (
    <span
      data-found-end
      title={fill(STRINGS.countTooltip, counts)}
      className={`tw:flex tw:w-12 tw:shrink-0 tw:items-start tw:gap-1 tw:pt-0.5 tw:text-xs tw:tabular-nums ${
        isMissing ? 'tw:text-destructive' : 'tw:text-muted-foreground'
      }`}
    >
      {statusIcon}
      <span>
        {isMissing ? <b className="tw:font-semibold">{counts.translated}</b> : counts.translated}/
        {counts.all}
      </span>
    </span>
  );
}

function AllSensesButton({ lemmaId }: { lemmaId: string }) {
  const { highlight, showHighlight, showProjectText } = useCombinedEditor();
  const { listing } = useEditorChapter();
  const { isOverEntry, showAgain } = useContext(OverEntryContext);
  const cardId = occurrencesCardId(lemmaId, undefined);
  const selection = useCardSelection('exegetical', cardId);
  return (
    <Button
      variant="outline"
      size="sm"
      title={STRINGS.allSensesTitle}
      aria-pressed={selection === 'active'}
      className={`tw:h-7 ${cardSelectionClassName(selection)}`}
      onClick={() => {
        const isShown = highlight?.owner === 'exegetical' && highlight.cardId === cardId;
        if (isOverEntry) {
          showAgain();
          if (!isShown) showHighlight(occurrencesHighlight(lemmaId, undefined, listing));
        } else if (isShown) showProjectText();
        else showHighlight(occurrencesHighlight(lemmaId, undefined, listing));
      }}
    >
      <ListTree className="tw:size-4" />
      {STRINGS.allSenses}
    </Button>
  );
}

function Entry({ lemmaId, verse }: { lemmaId: string; verse: VerseKey }) {
  const entry = LEXICON[lemmaId];
  const script = useWordScript();
  const { lang, dir } = entryScript(lemmaId);
  return (
    <div className="tw:space-y-3">
      <div className="tw:flex tw:items-baseline tw:justify-between tw:gap-2">
        <span className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-2">
          {script !== 'transliteration' && (
            <span dir={dir} lang={lang} className="tw:font-serif tw:text-2xl">
              {entry.lemma}
            </span>
          )}
          {script !== 'original' && (
            <span className={script === 'transliteration' ? 'tw:text-2xl tw:italic' : 'tw:italic'}>
              {entry.transliteration}
            </span>
          )}
          <span className="tw:text-muted-foreground">
            {entry.senses.map((sense) => sense.gloss).join('; ')}
          </span>
        </span>
        <Badge variant="secondary" className="tw:shrink-0">
          {entry.strongs}
        </Badge>
      </div>
      <div className="tw:text-xs tw:text-muted-foreground">{entry.partOfSpeech}</div>
      <Separator />
      <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
        <h3 className="tw:font-semibold">{STRINGS.senses}</h3>
        <AllSensesButton lemmaId={lemmaId} />
      </div>
      <div className="tw:space-y-2">
        {entry.senses.map((sense, index) => (
          <SenseCard
            key={sense.gloss}
            lemmaId={lemmaId}
            sense={index + 1}
            verse={verse}
            isNumbered={entry.senses.length > 1}
          />
        ))}
      </div>
      <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.sampleNote}</p>
    </div>
  );
}

function Message({ children }: { children: ReactNode }) {
  return <p className="tw:py-8 tw:text-center tw:text-sm tw:text-muted-foreground">{children}</p>;
}

function SelectedWord({ selected }: { selected: WordLocation | undefined }) {
  const { here } = useEditorChapter();
  const word = wordAt(selected);
  if (!selected && !sourceVerse(here))
    return <Message>{STRINGS.untagged(chapterVerseRef(here, here.verse))}</Message>;
  if (!selected || !word) return <Message>{STRINGS.empty}</Message>;
  if (word.lemmaId) return <Entry lemmaId={word.lemmaId} verse={here} />;
  const script = sourceChapter(selected)?.language === 'grc' ? 'grc' : 'hbo';
  return (
    <Message>
      <span
        dir={script === 'grc' ? 'ltr' : 'rtl'}
        lang={script}
        className="tw:font-serif tw:text-base tw:text-foreground"
      >
        {word.text}
      </span>{' '}
      {STRINGS.noEntry(word.gloss)}
    </Message>
  );
}

export function ExegeticalDictionaryPanel() {
  const { selectedWord, drawerRange } = useExegeticalState();
  useFollowEditorVerse();
  const { highlight, showProjectText, showHighlight, lastCardIds } = useCombinedEditor();
  const { chapter, here, listing, place } = useEditorChapter();
  const [isExpanded, setIsExpanded] = useState(false);
  // Alt+↓ and Alt+↑ highlight the next or previous sense of the entry, from the last one
  // highlighted; the bar's buttons step a sense's occurrences.
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const entryRef = useRef<HTMLDivElement>(null);
  useListStepper(
    'combined-exegetical-dictionary-tab',
    () => entryRef.current,
    (by) => {
      const lemmaId = wordAt(selectedWord)?.lemmaId;
      if (!lemmaId) return;
      // The sense whose occurrences show, else the one shown last.
      const lastCardId =
        highlight?.owner === 'exegetical' ? highlight.cardId : lastCardIds.exegetical;
      const last = lastCardId ? parseOccurrencesCardId(lastCardId) : undefined;
      const at = last?.lemmaId === lemmaId && last.sense !== undefined ? last.sense - 1 : -1;
      const index = steppedIndex(at, by, LEXICON[lemmaId].senses.length);
      if (index !== undefined) showHighlight(occurrencesHighlight(lemmaId, index + 1, listing));
    },
  );
  // The occurrences the project text highlights, listed in a panel beside it.
  const listed =
    highlight?.owner === 'exegetical' ? parseOccurrencesCardId(highlight.cardId) : undefined;
  // Showing another entry (a word clicked, or a verse without this one) closes the panel and the
  // highlight, which list the other entry's occurrences, unless All senses is listed. The same
  // entry in another verse keeps them, as when the editor steps through them.
  const lemmaId = wordAt(selectedWord)?.lemmaId;
  const listedLemmaId = listed?.lemmaId;
  // All senses stays chosen across a change of word: the new word's senses are listed at once.
  const isAllSensesListed = !!listed && listed.sense === undefined;
  useEffect(() => {
    if (!listedLemmaId || listedLemmaId === lemmaId) return;
    if (isAllSensesListed && lemmaId)
      showHighlight({
        ...occurrencesHighlight(lemmaId, undefined, listing),
        keepsEditorPlace: true,
      });
    else showProjectText();
    // Only a change of entry calls for it; the draft and the chapter are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lemmaId, listedLemmaId]);
  // Moving to another chapter with the occurrences listed lists them in that chapter instead; All
  // books lists every book's, wherever the editor is.
  const isAllBooks = listing.scope === 'all';
  const listedChapter = listed && highlight ? highlightChapter(highlight) : undefined;
  const isListedElsewhere = !!listed && !isAllBooks && !isSameChapter(listedChapter, chapter);
  useEffect(() => {
    if (isListedElsewhere && listed)
      showHighlight({
        ...occurrencesHighlight(listed.lemmaId, listed.sense, listing),
        keepsEditorPlace: true,
      });
    // Only moving to another chapter calls for it; the drafts are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isListedElsewhere, listed, chapter.book, chapter.chapter, showHighlight]);
  // The editor's chapter or All books (or the drawer's book or verse) changes the matches: the
  // selected occurrence stays selected when the new matches have it.
  const scopeKey = `${listing.scope} ${listing.bookOnly ?? ''} ${listing.verseOnly ?? ''}`;
  const shownScope = useRef(scopeKey);
  useEffect(() => {
    if (shownScope.current === scopeKey) return;
    shownScope.current = scopeKey;
    if (!listed || !highlight) return;
    const next = occurrencesHighlight(listed.lemmaId, listed.sense, listing);
    const selected =
      highlight.selectedMatch === undefined
        ? undefined
        : highlight.matches[highlight.selectedMatch];
    const at = (match: HighlightMatch | undefined, owner: EditorHighlight) => ({
      book: match?.book ?? owner.book ?? COMBINED_BOOK,
      chapter: match?.chapter ?? owner.chapter ?? COMBINED_CHAPTER,
    });
    const index = selected
      ? next.matches.findIndex(
          (match) =>
            match.verse === selected.verse &&
            match.start === selected.start &&
            isSameChapter(at(match, next), at(selected, highlight)),
        )
      : -1;
    showHighlight({
      ...next,
      selectedMatch: index >= 0 ? index : undefined,
      keepsEditorPlace: true,
    });
    // Only a change of scope calls for it; the rest is read as it is then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey]);
  // Changing the occurrences option while they show makes them clickable in the text, or not.
  const areMatchesClickable = !!listing.areMatchesClickable;
  useEffect(() => {
    if (!listed || !highlight || !!highlight.areMatchesClickable === areMatchesClickable) return;
    showHighlight({ ...highlight, areMatchesClickable, keepsEditorPlace: true });
    // Only the option calls for it; the highlight is read as it is then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areMatchesClickable]);
  // Over the entry, the listed occurrences cover it until Back (or ✕); another sense listed (chosen,
  // or stepped to) shows them again.
  const isOverEntry = place === 'drillDown' || place === 'drawer';
  const [isBackAtEntry, setIsBackAtEntry] = useState(false);
  const listedCardId = listed ? highlight?.cardId : undefined;
  useEffect(() => setIsBackAtEntry(false), [listedCardId]);
  const overEntry = useMemo(
    () => ({ isOverEntry, showAgain: () => setIsBackAtEntry(false) }),
    [isOverEntry],
  );
  const listedPlace = { ...listing, chapter: listedChapter ?? chapter };
  const listedGloss =
    listed &&
    (listed.sense === undefined
      ? LEXICON[listed.lemmaId].senses.map((each) => each.gloss).join('; ')
      : LEXICON[listed.lemmaId].senses[listed.sense - 1]?.gloss);
  const renderings = listed ? occurrenceRenderings(listed.lemmaId, listed.sense, listedPlace) : [];
  const drawerScope = (
    <FilterDropdown
      filter={{
        name: STRINGS.drawerScope,
        value: DRAWER_RANGES.find((range) => range.id === drawerRange)?.label ?? '',
        choices: DRAWER_RANGES.map((range) => (
          <FilterChoice
            key={range.id}
            isChecked={drawerRange === range.id}
            onSelect={() => setDrawerRange(range.id)}
          >
            {range.label}
          </FilterChoice>
        )),
      }}
    />
  );
  return (
    <OverEntryContext.Provider value={overEntry}>
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
        <VerseWords shownVerse={here} selected={selectedWord} />
        {/* The entry's area, which the occurrences cover (or slide over) when they show over it. */}
        <div className="tw:relative tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
          <div ref={entryRef} className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto tw:p-3">
            <SelectedWord selected={selectedWord} />
          </div>
          {listed && isOverEntry && !isBackAtEntry && (
            <OccurrencesOverList
              label={fill(STRINGS.drilledRegion, { gloss: listedGloss ?? '' })}
              title={<OccurrencesTitle lemmaId={listed.lemmaId} sense={listed.sense} />}
              subtitle={
                renderings.length > 0
                  ? fill(STRINGS.renderingsLine, { renderings: renderings.join(', ') })
                  : STRINGS.noRenderings
              }
              toolbar={place === 'drawer' ? drawerScope : <ScopeToggle />}
              backLabel={STRINGS.backToEntry}
              isDrawer={place === 'drawer'}
              onBack={() => setIsBackAtEntry(true)}
            >
              {({ summaryContainer, isWordOnly }) => (
                <div className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto">
                  <OccurrenceList
                    lemmaId={listed.lemmaId}
                    sense={listed.sense}
                    place={listedPlace}
                    isWholeVerse
                    isReferenceBeside
                    isStatusLeading
                    isWordOnly={isWordOnly}
                    isUnfoundStatusOnly={place === 'drawer'}
                    summaryContainer={summaryContainer}
                  />
                </div>
              )}
            </OccurrencesOverList>
          )}
        </div>
        {/* Only the panel lists them beside the text; in the text only, the highlights alone show
        them. */}
        {listed && place === 'panel' && (
          <HighlightPanel
            title={<OccurrencesHeader />}
            onClose={showProjectText}
            expansion={{
              isExpanded,
              onToggle: () => setIsExpanded((wasExpanded) => !wasExpanded),
              expandLabel: STRINGS.expandOccurrences,
              collapseLabel: STRINGS.collapseOccurrences,
            }}
          >
            <OccurrenceList
              lemmaId={listed.lemmaId}
              sense={listed.sense}
              place={listedPlace}
              isWholeVerse={isExpanded}
              isReferenceBeside={isExpanded}
            />
          </HighlightPanel>
        )}
      </div>
    </OverEntryContext.Provider>
  );
}
