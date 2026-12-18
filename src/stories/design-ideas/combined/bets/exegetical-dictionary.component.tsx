/**
 * Column 3's Dictionary tab in the Exegetical research bet: the entry of the word clicked in the
 * Source Language Tools, with the senses this verse uses marked "This verse" and the others dimmed.
 * Clicking a sense highlights its occurrences in the project text and lists them in a panel beside
 * the project text; "All senses" does so for every sense's occurrences, grouped by sense.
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
import { ChevronLeft, ChevronRight, EllipsisVertical, ListTree } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useRef } from 'react';
import {
  cardSelectionClassName,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { verseRef } from '../combined-text.data';
import {
  chapterOccurrences,
  LEXICON,
  SOURCE_VERSES,
  wordAt,
  type WordLocation,
} from './exegetical-hebrew.data';
import { HighlightPanel } from '../combined-highlight-panel.component';
import { steppedIndex, useListStepper } from '../combined-list-steps';
import {
  entryWordsInVerse,
  OccurrenceList,
  occurrencesCardId,
  occurrencesHighlight,
  occurrencesTitle,
  parseOccurrencesCardId,
} from './exegetical-occurrences.component';
import {
  selectWord,
  setWordScript,
  useExegeticalState,
  useFollowEditorVerse,
  useWordScript,
  WORD_SCRIPTS,
} from './exegetical-store';

const STRINGS = {
  wordsInVerse: (verse: number) => `Words in ${verseRef(verse)}`,
  empty: 'Click a word in the Source Language Tools to see its entry.',
  untagged: (reference: string) =>
    `${reference} has no tagged words in this sample. Genesis 1:1–5, 21 and 26–27 are tagged.`,
  noEntry: (gloss: string) => `(“${gloss}”) is a small word with no dictionary entry.`,
  senses: 'Senses',
  allSenses: 'All senses',
  allSensesTitle: 'Highlight the occurrences of every sense in the project text',
  thisVerse: 'This verse',
  possibleHere: 'Possible here',
  senseTitle: 'Highlight this sense’s occurrences in the project text',
  occurrenceCounts: (inChapter: number, elsewhere: number) =>
    `${inChapter} in Genesis 1 · ${elsewhere} elsewhere`,
  sampleNote: 'Sample entries, simplified for this design.',
  viewOptions: 'View options',
  showWordsAs: 'Show words as',
  previousWord: 'Previous word',
  nextWord: 'Next word',
  atFirstWord: 'This is the verse’s first word',
  atLastWord: 'This is the verse’s last word',
};

/** Keeps arrow keys in the toggle rather than letting the menu move its highlight. */
function keepKeysInGroup(event: KeyboardEvent) {
  if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation();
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
        <DropdownMenuLabel>{STRINGS.showWordsAs}</DropdownMenuLabel>
        {/* A control, not a menu item: choosing leaves the menu open. */}
        <div className="tw:px-2 tw:py-1">
          <ToggleGroup
            onKeyDown={keepKeysInGroup}
            type="single"
            size="sm"
            variant="outline"
            aria-label={STRINGS.showWordsAs}
            value={script}
            onValueChange={(value) => {
              const next = WORD_SCRIPTS.find((option) => option.id === value);
              if (next) setWordScript(next.id);
            }}
          >
            {WORD_SCRIPTS.map(({ id, label }) => (
              <ToggleGroupItem
                key={id}
                value={id}
                className="tw:px-3 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted tw:data-[state=on]:bg-primary/20"
              >
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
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
function VerseWords({ selected }: { selected: WordLocation }) {
  const script = useWordScript();
  const verse = SOURCE_VERSES.find((candidate) => candidate.verse === selected.verse);
  const selectedLemmaId = verse?.words[selected.index]?.lemmaId;
  const firsts = entryWordsInVerse(selected.verse);
  const selectedPosition = firsts.findIndex(
    ({ index }) => verse?.words[index]?.lemmaId === selectedLemmaId,
  );
  const isRtl = script !== 'transliteration';

  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const rowRef = useRef<HTMLDivElement>(null);
  const selectedButton = () =>
    rowRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? undefined;
  useEffect(() => {
    const row = rowRef.current;
    const button = selectedButton();
    if (row && button) scrollWordIntoView(row, button, 'smooth');
  }, [selected.verse, selected.index, script]);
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

  if (!verse) return undefined;
  const step = (by: number) => {
    // From a small word without an entry (position -1), Next goes to the first word.
    const target = firsts[selectedPosition + by];
    if (target) selectWord(target);
  };
  const isFirst = selectedPosition <= 0;
  const isLast = selectedPosition === firsts.length - 1;
  const previous = (
    <WordStepButton
      label={STRINGS.previousWord}
      disabledReason={isFirst ? STRINGS.atFirstWord : undefined}
      onClick={() => step(-1)}
    >
      {isRtl ? <ChevronRight /> : <ChevronLeft />}
    </WordStepButton>
  );
  const next = (
    <WordStepButton
      label={STRINGS.nextWord}
      disabledReason={isLast ? STRINGS.atLastWord : undefined}
      onClick={() => step(1)}
    >
      {isRtl ? <ChevronLeft /> : <ChevronRight />}
    </WordStepButton>
  );
  return (
    <div className="tw:shrink-0 tw:space-y-1.5 tw:border-b tw:px-3 tw:py-2">
      <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
        <div className="tw:text-xs tw:text-muted-foreground">
          {STRINGS.wordsInVerse(verse.verse)}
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
          {firsts.map(({ index }) => {
            const lemmaId = verse.words[index]?.lemmaId;
            if (!lemmaId) return undefined;
            return (
              <Button
                key={lemmaId}
                variant="ghost"
                size="sm"
                title={`${script === 'transliteration' ? LEXICON[lemmaId].lemma : LEXICON[lemmaId].transliteration} — ${LEXICON[lemmaId].senses[0].gloss}`}
                aria-pressed={lemmaId === selectedLemmaId}
                className={`tw:h-auto tw:min-h-7 tw:shrink-0 tw:gap-1.5 tw:px-2 tw:py-0.5 ${lemmaId === selectedLemmaId ? 'tw:bg-primary/20 tw:hover:bg-primary/20' : ''}`}
                onClick={() => selectWord({ verse: verse.verse, index })}
              >
                {script !== 'transliteration' && (
                  <span lang="he" className="tw:font-serif tw:text-base">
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
  verse: number;
  isNumbered: boolean;
}) {
  const { verses, highlight, showHighlight, showProjectText } = useCombinedEditor();
  const cardId = occurrencesCardId(lemmaId, sense);
  const selection = useCardSelection('exegetical', cardId);
  const data = LEXICON[lemmaId].senses[sense - 1];
  const isInVerse = chapterOccurrences(lemmaId, sense).some(
    (occurrence) => occurrence.verse === verse,
  );
  const possibleHere = data.alsoReadIn?.verse === verse ? data.alsoReadIn.note : undefined;
  const inChapterCount = chapterOccurrences(lemmaId, sense).length;
  return (
    <button
      type="button"
      title={STRINGS.senseTitle}
      aria-pressed={selection === 'active'}
      onClick={() => {
        if (highlight?.owner === 'exegetical' && highlight.cardId === cardId) showProjectText();
        else showHighlight(occurrencesHighlight(lemmaId, sense, verses));
      }}
      className={`tw:block tw:w-full tw:rounded-xl tw:border tw:p-3 tw:text-start ${selection === 'active' ? '' : 'tw:hover:bg-muted/50'} ${cardSelectionClassName(selection)}`}
    >
      <div className={isInVerse || possibleHere ? '' : 'tw:opacity-60'}>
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
            {STRINGS.occurrenceCounts(inChapterCount, data.elsewhere?.length ?? 0)}
          </span>
        </div>
      </div>
    </button>
  );
}

function AllSensesButton({ lemmaId }: { lemmaId: string }) {
  const { verses, highlight, showHighlight, showProjectText } = useCombinedEditor();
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
        if (highlight?.owner === 'exegetical' && highlight.cardId === cardId) showProjectText();
        else showHighlight(occurrencesHighlight(lemmaId, undefined, verses));
      }}
    >
      <ListTree className="tw:size-4" />
      {STRINGS.allSenses}
    </Button>
  );
}

function Entry({ lemmaId, verse }: { lemmaId: string; verse: number }) {
  const entry = LEXICON[lemmaId];
  const script = useWordScript();
  return (
    <div className="tw:space-y-3">
      <div className="tw:flex tw:items-baseline tw:justify-between tw:gap-2">
        <span className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-2">
          {script !== 'transliteration' && (
            <span dir="rtl" lang="he" className="tw:font-serif tw:text-2xl">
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
  const { location } = useCombinedEditor();
  const word = wordAt(selected);
  if (!selected && SOURCE_VERSES.every((verse) => verse.verse !== location.verse))
    return (
      <Message>
        {STRINGS.untagged(`${location.book} ${location.chapter}:${location.verse}`)}
      </Message>
    );
  if (!selected || !word) return <Message>{STRINGS.empty}</Message>;
  if (word.lemmaId) return <Entry lemmaId={word.lemmaId} verse={selected.verse} />;
  return (
    <Message>
      <span dir="rtl" lang="he" className="tw:font-serif tw:text-base tw:text-foreground">
        {word.text}
      </span>{' '}
      {STRINGS.noEntry(word.gloss)}
    </Message>
  );
}

export function ExegeticalDictionaryPanel() {
  const { selectedWord } = useExegeticalState();
  useFollowEditorVerse();
  const { highlight, showProjectText, showHighlight, verses, lastCardIds } = useCombinedEditor();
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
      if (index !== undefined) showHighlight(occurrencesHighlight(lemmaId, index + 1, verses));
    },
  );
  // The occurrences the project text highlights, listed in a panel beside it.
  const listed =
    highlight?.owner === 'exegetical' ? parseOccurrencesCardId(highlight.cardId) : undefined;
  // Showing another entry (a word clicked, or a verse without this one) closes the panel and the
  // highlight: they list the other entry's occurrences. The same entry in another verse keeps them,
  // as when the editor steps through them.
  const lemmaId = wordAt(selectedWord)?.lemmaId;
  const listedLemmaId = listed?.lemmaId;
  useEffect(() => {
    if (listedLemmaId && listedLemmaId !== lemmaId) showProjectText();
  }, [lemmaId, listedLemmaId, showProjectText]);
  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      {selectedWord && <VerseWords selected={selectedWord} />}
      <div ref={entryRef} className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto tw:p-3">
        <SelectedWord selected={selectedWord} />
      </div>
      {listed && (
        <HighlightPanel
          title={occurrencesTitle(listed.lemmaId, listed.sense)}
          onClose={showProjectText}
        >
          <OccurrenceList lemmaId={listed.lemmaId} sense={listed.sense} />
        </HighlightPanel>
      )}
    </div>
  );
}
