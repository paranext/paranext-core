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
import { EllipsisVertical, ListTree } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react';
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
  OccurrenceList,
  occurrencesCardId,
  occurrencesHighlight,
  occurrencesTitle,
  parseOccurrencesCardId,
} from './exegetical-occurrences.component';
import { selectWord, useExegeticalState } from './exegetical-store';

const STRINGS = {
  wordsInVerse: (verse: number) => `Words in ${verseRef(verse)}`,
  empty: 'Click a word in the Source Language Tools to see its entry.',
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
  original: 'Original',
  transliteration: 'Transliteration',
  both: 'Both',
};

/** How the Dictionary tab writes a Hebrew word: in Hebrew, transliterated, or both. */
type WordScript = 'original' | 'transliteration' | 'both';

const WORD_SCRIPTS: readonly { id: WordScript; label: string }[] = [
  { id: 'original', label: STRINGS.original },
  { id: 'transliteration', label: STRINGS.transliteration },
  { id: 'both', label: STRINGS.both },
];

let wordScript: WordScript = 'both';
const wordScriptListeners = new Set<() => void>();

function subscribeToWordScript(listener: () => void) {
  wordScriptListeners.add(listener);
  return () => {
    wordScriptListeners.delete(listener);
  };
}

function setWordScript(next: WordScript) {
  wordScript = next;
  wordScriptListeners.forEach((listener) => listener());
}

function useWordScript() {
  return useSyncExternalStore(subscribeToWordScript, () => wordScript);
}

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

/** The verse's words that have an entry, one per entry. */
function VerseWords({ selected }: { selected: WordLocation }) {
  const script = useWordScript();
  const verse = SOURCE_VERSES.find((candidate) => candidate.verse === selected.verse);
  if (!verse) return undefined;
  const selectedLemmaId = verse.words[selected.index]?.lemmaId;
  const seen = new Set<string>();
  const firsts = verse.words.flatMap((word, index) => {
    if (!word.lemmaId || seen.has(word.lemmaId)) return [];
    seen.add(word.lemmaId);
    return [{ lemmaId: word.lemmaId, index }];
  });
  return (
    <div className="tw:shrink-0 tw:space-y-1.5 tw:border-b tw:px-3 tw:py-2">
      <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
        <div className="tw:text-xs tw:text-muted-foreground">
          {STRINGS.wordsInVerse(verse.verse)}
        </div>
        <DictionaryViewOptionsMenu />
      </div>
      <div
        dir={script === 'transliteration' ? 'ltr' : 'rtl'}
        className="tw:flex tw:flex-wrap tw:gap-1"
      >
        {firsts.map(({ lemmaId, index }) => (
          <Button
            key={lemmaId}
            variant="ghost"
            size="sm"
            title={`${script === 'transliteration' ? LEXICON[lemmaId].lemma : LEXICON[lemmaId].transliteration} — ${LEXICON[lemmaId].senses[0].gloss}`}
            aria-pressed={lemmaId === selectedLemmaId}
            className={`tw:h-auto tw:min-h-7 tw:gap-1.5 tw:px-2 tw:py-0.5 ${lemmaId === selectedLemmaId ? 'tw:bg-primary/20 tw:hover:bg-primary/20' : ''}`}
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
        ))}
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
  const { selectedWord } = useExegeticalState();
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
        else showHighlight(occurrencesHighlight(lemmaId, sense, verses, selectedWord));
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
  const { selectedWord } = useExegeticalState();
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
        else showHighlight(occurrencesHighlight(lemmaId, undefined, verses, selectedWord));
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
  const word = wordAt(selected);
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
  const { highlight, showProjectText, showHighlight, verses, lastCardIds } = useCombinedEditor();
  // Alt+↓ and Alt+↑ highlight the next or previous sense of the entry while no sense's occurrences
  // show (their bar steps those), from the last one highlighted.
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const entryRef = useRef<HTMLDivElement>(null);
  useListStepper(
    'combined-exegetical-dictionary-tab',
    () => entryRef.current,
    (by) => {
      const lemmaId = wordAt(selectedWord)?.lemmaId;
      if (!lemmaId) return;
      const last = lastCardIds.exegetical
        ? parseOccurrencesCardId(lastCardIds.exegetical)
        : undefined;
      const at = last?.lemmaId === lemmaId && last.sense !== undefined ? last.sense - 1 : -1;
      const index = steppedIndex(at, by, LEXICON[lemmaId].senses.length);
      if (index !== undefined)
        showHighlight(occurrencesHighlight(lemmaId, index + 1, verses, selectedWord));
    },
  );
  // The occurrences the project text highlights, listed in a panel beside it.
  const listed =
    highlight?.owner === 'exegetical' ? parseOccurrencesCardId(highlight.cardId) : undefined;
  // Choosing another word closes the panel and the highlight: they list the previous word's
  // occurrences.
  const wordKey = selectedWord ? `${selectedWord.verse}:${selectedWord.index}` : undefined;
  const shownWordKey = useRef(wordKey);
  const isListing = !!listed;
  useEffect(() => {
    if (shownWordKey.current === wordKey) return;
    shownWordKey.current = wordKey;
    if (isListing) showProjectText();
  }, [wordKey, isListing, showProjectText]);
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
