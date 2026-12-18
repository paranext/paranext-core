/**
 * The occurrences of a sense, or of every sense of an entry, as the Exegetical research bet shows
 * them in a panel beside the project text while the project text highlights them: each occurrence
 * of the Hebrew or Greek word, with its verse of the project's draft and the rendering marked.
 * Clicking an occurrence in the editor's chapter scrolls the project text to it and outlines it
 * there; All books adds the other tagged chapters' occurrences and a few illustrative verses.
 */
import { Badge, ToggleGroup, ToggleGroupItem } from 'platform-bible-react';
import { useEffect, useRef } from 'react';
import { type EditorHighlight, useCombinedEditor } from '../combined-editor.context';
import { OccurrenceSnippet } from '../combined-occurrence-snippet.component';
import { useDraftVerses } from '../combined-draft-verses';
import { COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import {
  type ChapterKey,
  chapterName,
  type ChapterOccurrence,
  chapterOccurrences,
  chapterVerseRef,
  entryScript,
  isSameChapter,
  LEXICON,
  sourceVerse,
  type WordLocation,
} from './exegetical-chapters';
import { findPhrase } from './exegetical-hebrew.data';
import {
  type OccurrenceScope,
  setOccurrenceScope,
  useExegeticalState,
  useWordScript,
} from './exegetical-store';

const STRINGS = {
  occurrencesForSense: (sense: number) => `Occurrences for sense ${sense}:`,
  occurrencesForAllSenses: 'Occurrences for all senses',
  barTitle: 'Dictionary:',
  barSense: (sense: number, gloss: string) => `sense ${sense}: ${gloss}`,
  barAllSenses: 'all senses',
  scope: 'Occurrences to show',

  allScope: 'All books',
  senseHeading: (sense: number, gloss: string) => `${sense}. ${gloss}`,
  count: (count: number) => `${count} ${count === 1 ? 'occurrence' : 'occurrences'}`,
  notRendered: 'Not translated in the draft',
  notDrafted: 'Not drafted in this project yet',
  bsb: 'BSB',
  noOccurrences: 'No occurrences in the tagged sample verses.',
  sampleNote:
    'Sample data: only Genesis 1:1–5, 21 and 26–27, Exodus 1 and John 1 are tagged; other books show a few illustrative verses.',
  goToVerse: 'Show this verse in the project text',
  clearSelection: 'Clear the selected occurrence',
};

const cardIdFor = (lemmaId: string, sense: number | undefined) =>
  `sense:${lemmaId}:${sense ?? 'all'}`;

/** A row's reference and text: the reference stands above the text while the list is narrow. */
const ROW_BODY_CLASS_NAME =
  'tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-0.5 tw:@min-[28rem]:flex-row tw:@min-[28rem]:gap-3';
const ROW_REFERENCE_CLASS_NAME =
  'tw:shrink-0 tw:pt-0.5 tw:text-xs tw:font-medium tw:text-muted-foreground tw:@min-[28rem]:w-20';

/** The chapter a highlight's matches are in: Genesis 1 unless it names another. */
export const highlightChapter = (highlight: { book?: string; chapter?: number }): ChapterKey => ({
  book: highlight.book ?? COMBINED_BOOK,
  chapter: highlight.chapter ?? COMBINED_CHAPTER,
});

function HebrewForm({ occurrence }: { occurrence: ChapterOccurrence }) {
  const script = occurrence.word.lemmaId ? entryScript(occurrence.word.lemmaId) : undefined;
  return (
    <span className="tw:flex tw:shrink-0 tw:flex-col tw:items-end">
      <span dir={script?.dir} lang={script?.lang} className="tw:font-serif tw:text-lg tw:leading-6">
        {occurrence.word.text}
      </span>
      <span className="tw:text-xs tw:text-muted-foreground">{occurrence.word.gloss}</span>
    </span>
  );
}

function ChapterOccurrenceRow({
  cardId,
  index,
  occurrence,
}: {
  /** The card of the list the row is in: a sense, or all of an entry's senses. */
  cardId: string;
  /** The row's place among the list's occurrences in the highlight's chapter, as in its matches. */
  index: number;
  occurrence: ChapterOccurrence;
}) {
  const { highlight, selectHighlightMatch } = useCombinedEditor();
  const verses = useDraftVerses(occurrence.book, occurrence.chapter);
  const text = verses[occurrence.verse - 1] ?? '';
  const range = occurrence.word.draft ? findPhrase(text, occurrence.word.draft) : undefined;
  const isSelected =
    highlight?.owner === 'exegetical' &&
    highlight.cardId === cardId &&
    highlight.selectedMatch === index;
  // Previous and Next occurrence in the editor's bar select rows the list may have scrolled past.
  // eslint-disable-next-line no-null/no-null
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isSelected) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [isSelected]);
  return (
    <li>
      <button
        ref={ref}
        type="button"
        title={isSelected ? STRINGS.clearSelection : STRINGS.goToVerse}
        aria-current={isSelected || undefined}
        // A click on the selected occurrence clears the selection; the list stays open.
        onClick={() => selectHighlightMatch(isSelected ? undefined : index)}
        className={`tw:flex tw:w-full tw:items-start tw:gap-3 tw:rounded-lg tw:px-3 tw:py-2 tw:text-start ${
          isSelected ? 'tw:bg-primary/10' : 'tw:hover:bg-muted/50'
        }`}
      >
        <span className={ROW_BODY_CLASS_NAME}>
          <span className={ROW_REFERENCE_CLASS_NAME}>
            {chapterVerseRef(occurrence, occurrence.verse)}
          </span>
          <span className="tw:min-w-0 tw:flex-1 tw:font-serif tw:text-sm tw:leading-6">
            <OccurrenceSnippet text={text} start={range?.start} end={range?.end} />
            {!occurrence.word.draft && (
              <Badge variant="muted" className="tw:ms-2 tw:align-middle tw:font-sans">
                {STRINGS.notRendered}
              </Badge>
            )}
          </span>
        </span>
        <HebrewForm occurrence={occurrence} />
      </button>
    </li>
  );
}

/** An occurrence in another tagged chapter, with that chapter's draft: shown, not selectable. */
function OtherChapterOccurrenceRow({ occurrence }: { occurrence: ChapterOccurrence }) {
  const verses = useDraftVerses(occurrence.book, occurrence.chapter);
  const text = verses[occurrence.verse - 1] ?? '';
  const range = occurrence.word.draft ? findPhrase(text, occurrence.word.draft) : undefined;
  return (
    <li className="tw:flex tw:items-start tw:gap-3 tw:px-3 tw:py-2">
      <span className={ROW_BODY_CLASS_NAME}>
        <span className={ROW_REFERENCE_CLASS_NAME}>
          {chapterVerseRef(occurrence, occurrence.verse)}
        </span>
        <span className="tw:min-w-0 tw:flex-1 tw:font-serif tw:text-sm tw:leading-6">
          <OccurrenceSnippet text={text} start={range?.start} end={range?.end} />
          {!occurrence.word.draft && (
            <Badge variant="muted" className="tw:ms-2 tw:align-middle tw:font-sans">
              {STRINGS.notRendered}
            </Badge>
          )}
        </span>
      </span>
      <HebrewForm occurrence={occurrence} />
    </li>
  );
}

function SenseOccurrences({
  lemmaId,
  sense,
  isOnlySense,
  scope,
  chapter,
  firstIndex,
}: {
  lemmaId: string;
  sense: number;
  /** Whether the list is for this one sense, so it needs no heading. */
  isOnlySense: boolean;
  scope: OccurrenceScope;
  /** The chapter the highlight's matches are in. */
  chapter: ChapterKey;
  /** The index of the sense's first occurrence in `chapter` among the whole list's. */
  firstIndex: number;
}) {
  const senseData = LEXICON[lemmaId].senses[sense - 1];
  const inChapter = chapterOccurrences(lemmaId, sense, chapter);
  const otherChapters =
    scope === 'all'
      ? chapterOccurrences(lemmaId, sense).filter(
          (occurrence) => !isSameChapter(occurrence, chapter),
        )
      : [];
  const elsewhere = scope === 'all' ? (senseData.elsewhere ?? []) : [];
  const count = inChapter.length + otherChapters.length + elsewhere.length;
  return (
    <section className="tw:space-y-1">
      {!isOnlySense && (
        <h3 className="tw:flex tw:items-baseline tw:gap-2 tw:border-b tw:px-3 tw:pt-3 tw:pb-1 tw:text-sm tw:font-semibold">
          {STRINGS.senseHeading(sense, senseData.gloss)}
          <span className="tw:text-xs tw:font-normal tw:text-muted-foreground">
            {STRINGS.count(count)}
          </span>
        </h3>
      )}
      {count === 0 && (
        <p className="tw:px-3 tw:py-2 tw:text-sm tw:text-muted-foreground">
          {STRINGS.noOccurrences}
        </p>
      )}
      <ul>
        {inChapter.map((occurrence, at) => (
          <ChapterOccurrenceRow
            key={`${occurrence.verse}:${occurrence.index}`}
            cardId={cardIdFor(lemmaId, isOnlySense ? sense : undefined)}
            index={firstIndex + at}
            occurrence={occurrence}
          />
        ))}
        {otherChapters.map((occurrence) => (
          <OtherChapterOccurrenceRow
            key={`${occurrence.book}:${occurrence.chapter}:${occurrence.verse}:${occurrence.index}`}
            occurrence={occurrence}
          />
        ))}
        {elsewhere.map((occurrence) => (
          <li key={occurrence.ref} className="tw:flex tw:items-start tw:gap-3 tw:px-3 tw:py-2">
            <span className={ROW_BODY_CLASS_NAME}>
              <span className={ROW_REFERENCE_CLASS_NAME}>{occurrence.ref}</span>
              <span className="tw:min-w-0 tw:flex-1 tw:text-sm tw:leading-6">
                <span className="tw:block tw:text-muted-foreground tw:italic">
                  {STRINGS.notDrafted}
                </span>
                <span className="tw:font-serif">
                  <span className="tw:me-1 tw:text-xs tw:text-muted-foreground">{STRINGS.bsb}</span>
                  {occurrence.text}
                </span>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The senses a list shows: the one sense, or all of the entry's. */
function listedSenses(lemmaId: string, sense: number | undefined) {
  return sense === undefined ? LEXICON[lemmaId].senses.map((_, index) => index + 1) : [sense];
}

/** A list's occurrences in a chapter in its order, sense by sense: the highlight's matches. */
function listedChapterOccurrences(lemmaId: string, sense: number | undefined, chapter: ChapterKey) {
  return listedSenses(lemmaId, sense).flatMap((number) =>
    chapterOccurrences(lemmaId, number, chapter),
  );
}

/** The occurrences of a sense, or of all of an entry's senses, grouped by sense. */
export function OccurrenceList({
  lemmaId,
  sense,
  chapter,
}: {
  lemmaId: string;
  sense: number | undefined;
  /** The chapter the highlight's matches are in. */
  chapter: ChapterKey;
}) {
  const { occurrenceScope } = useExegeticalState();
  const senses = listedSenses(lemmaId, sense);
  const firstIndexes = senses.map((_, at) =>
    senses
      .slice(0, at)
      .reduce((sum, number) => sum + chapterOccurrences(lemmaId, number, chapter).length, 0),
  );
  return (
    <div className="tw:@container tw:mx-auto tw:max-w-[48rem] tw:space-y-2 tw:px-3 tw:py-3">
      {senses.map((number, at) => (
        <SenseOccurrences
          key={number}
          lemmaId={lemmaId}
          sense={number}
          isOnlySense={sense !== undefined}
          scope={occurrenceScope}
          chapter={chapter}
          firstIndex={firstIndexes[at]}
        />
      ))}
      <p className="tw:px-3 tw:pt-4 tw:text-xs tw:text-muted-foreground">{STRINGS.sampleNote}</p>
    </div>
  );
}

/** This chapter or All books: the occurrences the list shows. */
export function ScopeToggle({ chapter }: { chapter: ChapterKey }) {
  const { occurrenceScope } = useExegeticalState();
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      aria-label={STRINGS.scope}
      value={occurrenceScope}
      onValueChange={(value) => {
        if (value === 'chapter' || value === 'all') setOccurrenceScope(value);
      }}
    >
      <ToggleGroupItem
        className="tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted tw:data-[state=on]:bg-primary/20"
        value="chapter"
      >
        {chapterName(chapter)}
      </ToggleGroupItem>
      <ToggleGroupItem
        className="tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted tw:data-[state=on]:bg-primary/20"
        value="all"
      >
        {STRINGS.allScope}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

/** A list's card id back to its entry and sense (`undefined` for all senses). */
export function parseOccurrencesCardId(
  cardId: string,
): { lemmaId: string; sense: number | undefined } | undefined {
  const match = /^sense:(.+):(\d+|all)$/.exec(cardId);
  if (!match || !LEXICON[match[1]]) return undefined;
  return { lemmaId: match[1], sense: match[2] === 'all' ? undefined : Number(match[2]) };
}

/** The heading of a sense's occurrences, or of all of an entry's senses, over their list. */
export function occurrencesTitle(lemmaId: string, sense: number | undefined) {
  if (sense === undefined) return STRINGS.occurrencesForAllSenses;
  return (
    <span className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-x-1.5">
      <span>{STRINGS.occurrencesForSense(sense)}</span>
      <span className="tw:font-serif tw:text-base tw:font-bold">
        {LEXICON[lemmaId].senses[sense - 1]?.gloss}
      </span>
    </span>
  );
}

/**
 * The editor bar's title: the entry's lemma, then its sense or all senses; narrow, the sense wraps
 * below the lemma.
 */
/** The entry's word in the bar, written as the Dictionary's "Show words as" says. */
function BarWord({ lemmaId }: { lemmaId: string }) {
  const entry = LEXICON[lemmaId];
  const script = useWordScript();
  const { lang, dir } = entryScript(lemmaId);
  return (
    <>
      {script !== 'transliteration' && (
        <span lang={lang} dir={dir} className="tw:font-semibold">
          {entry.lemma}
        </span>
      )}
      {script !== 'original' && (
        <span className="tw:font-semibold tw:italic">{entry.transliteration}</span>
      )}
    </>
  );
}

function barTitle(lemmaId: string, sense: number | undefined) {
  const entry = LEXICON[lemmaId];
  const gloss = sense === undefined ? undefined : entry.senses[sense - 1]?.gloss;
  return (
    <span className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-x-2">
      <span className="tw:flex tw:items-baseline tw:gap-1.5">
        <span className="tw:font-normal">{STRINGS.barTitle}</span>
        <BarWord lemmaId={lemmaId} />
      </span>
      <span className="tw:font-normal tw:text-muted-foreground">
        {sense === undefined || gloss === undefined
          ? STRINGS.barAllSenses
          : STRINGS.barSense(sense, gloss)}
      </span>
    </span>
  );
}

/**
 * A verse's words that have an entry, one per entry (its first in the verse), as the Dictionary
 * tab's word buttons list them.
 */
export function entryWordsInVerse(verse: ChapterKey & { verse: number }): WordLocation[] {
  const words = sourceVerse(verse)?.words ?? [];
  const seen = new Set<string>();
  return words.flatMap((word, index) => {
    if (!word.lemmaId || seen.has(word.lemmaId)) return [];
    seen.add(word.lemmaId);
    return [{ book: verse.book, chapter: verse.chapter, verse: verse.verse, index }];
  });
}

/**
 * The project text's highlight of one sense's occurrences in a chapter, or of all of an entry's
 * senses, with the rendering of each marked in the chapter's draft (`verses`). The Dictionary tab
 * lists them in its panel while it shows.
 *
 * No match starts selected, so the project text is not dimmed until the user picks an occurrence in
 * the list or steps to one with the bar's Previous and Next (after the chapter | All books
 * toggle).
 */
export function occurrencesHighlight(
  lemmaId: string,
  sense: number | undefined,
  verses: readonly string[],
  chapter: ChapterKey,
): EditorHighlight {
  const listed = listedChapterOccurrences(lemmaId, sense, chapter);
  const matches = listed.map((occurrence) => {
    const text = verses[occurrence.verse - 1] ?? '';
    const range = occurrence.word.draft ? findPhrase(text, occurrence.word.draft) : undefined;
    return range
      ? { verse: occurrence.verse, text: text.slice(range.start, range.end), start: range.start }
      : { verse: occurrence.verse };
  });
  return {
    owner: 'exegetical',
    cardId: cardIdFor(lemmaId, sense),
    title: barTitle(lemmaId, sense),
    actions: <ScopeToggle chapter={chapter} />,
    openTab: { tabId: 'combined-exegetical-dictionary-tab', label: 'Dictionary' },
    matches,
    // Genesis 1 is the editor's default chapter for a highlight.
    ...(isSameChapter(chapter, { book: COMBINED_BOOK, chapter: COMBINED_CHAPTER })
      ? {}
      : { book: chapter.book, chapter: chapter.chapter }),
    isUndimmedUntilSelected: true,
    stepsThroughMatches: true,
  };
}

export { cardIdFor as occurrencesCardId };
