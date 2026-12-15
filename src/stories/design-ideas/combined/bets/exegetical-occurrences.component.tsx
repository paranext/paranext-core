/**
 * The occurrences of a sense, or of every sense of an entry, as the Exegetical research bet shows
 * them in a drawer beside the project text: each verse of the project's draft with the rendering of
 * the Hebrew word marked, and the word itself. Clicking a Genesis 1 occurrence shows that verse in
 * the project text, with the drawer still open and the occurrence selected in it.
 */
import { Badge, ToggleGroup, ToggleGroupItem } from 'platform-bible-react';
import { type EditorTakeover, useCombinedEditor } from '../combined-editor.context';
import { COMBINED_BOOK_NAME, COMBINED_CHAPTER, verseRef } from '../combined-text.data';
import {
  type ChapterOccurrence,
  chapterOccurrences,
  findPhrase,
  LEXICON,
  type LexicalEntry,
} from './exegetical-hebrew.data';
import { type OccurrenceScope, setOccurrenceScope, useExegeticalState } from './exegetical-store';

const STRINGS = {
  title: (entry: LexicalEntry, sense: number | undefined) =>
    sense === undefined
      ? `Occurrences of ${entry.lemma} ${entry.transliteration} — all senses`
      : `Occurrences of ${entry.lemma} ‘${entry.senses[sense - 1]?.gloss}’ — sense ${sense}`,
  scope: 'Occurrences to show',
  chapterScope: `${COMBINED_BOOK_NAME} ${COMBINED_CHAPTER}`,
  allScope: 'All books',
  senseHeading: (sense: number, gloss: string) => `${sense}. ${gloss}`,
  count: (count: number) => `${count} ${count === 1 ? 'occurrence' : 'occurrences'}`,
  notRendered: 'Not translated in the draft',
  notDrafted: 'Not drafted in this project yet',
  bsb: 'BSB',
  noOccurrences: 'No occurrences in the tagged sample verses.',
  sampleNote:
    'Sample data: only Genesis 1:1–5, 21 and 26–27 are tagged; other books show a few illustrative verses.',
  goToVerse: 'Show this verse in the project text',
};

const cardIdFor = (lemmaId: string, sense: number | undefined) =>
  `sense:${lemmaId}:${sense ?? 'all'}`;

function DraftMark({ text }: { text: string }) {
  return (
    <mark className="tw:rounded-sm tw:bg-yellow-200 tw:px-0.5 tw:text-inherit tw:dark:bg-yellow-700/60">
      {text}
    </mark>
  );
}

function HebrewForm({ occurrence }: { occurrence: ChapterOccurrence }) {
  return (
    <span className="tw:flex tw:shrink-0 tw:flex-col tw:items-end">
      <span dir="rtl" lang="he" className="tw:font-serif tw:text-lg tw:leading-6">
        {occurrence.word.text}
      </span>
      <span className="tw:text-xs tw:text-muted-foreground">{occurrence.word.gloss}</span>
    </span>
  );
}

/** Shown under the verse while the project text is focused on one occurrence. */
function FocusNote({ lemmaId, occurrence }: { lemmaId: string; occurrence: ChapterOccurrence }) {
  const entry = LEXICON[lemmaId];
  return (
    <span className="tw:flex tw:items-center tw:gap-3 tw:rounded-lg tw:border tw:bg-muted/40 tw:px-3 tw:py-2">
      <span dir="rtl" lang="he" className="tw:font-serif tw:text-lg">
        {occurrence.word.text}
      </span>
      <span className="tw:min-w-0 tw:flex-1 tw:text-muted-foreground">
        {entry.transliteration} ·{' '}
        {STRINGS.senseHeading(
          occurrence.word.sense,
          entry.senses[occurrence.word.sense - 1]?.gloss ?? '',
        )}
      </span>
    </span>
  );
}

function ChapterOccurrenceRow({
  lemmaId,
  sense,
  occurrence,
}: {
  lemmaId: string;
  sense: number | undefined;
  occurrence: ChapterOccurrence;
}) {
  const { verses, focus, showFocus } = useCombinedEditor();
  const text = verses[occurrence.verse - 1] ?? '';
  const range = occurrence.word.draft ? findPhrase(text, occurrence.word.draft) : undefined;
  const cardId = cardIdFor(lemmaId, sense);
  // The row whose verse shows in the text beside the drawer: its focus is this card's, on this
  // verse, with this occurrence's words marked (a verse can hold two occurrences).
  const isSelected =
    focus?.owner === 'exegetical' &&
    focus.cardId === cardId &&
    focus.range.start === occurrence.verse &&
    (focus.marks?.[0]?.start ?? -1) === (range?.start ?? -1);
  return (
    <li>
      <button
        type="button"
        title={STRINGS.goToVerse}
        aria-current={isSelected || undefined}
        onClick={() =>
          showFocus({
            owner: 'exegetical',
            // The drawer's card, so the sense stays the selected card while the verse shows.
            cardId,
            range: { start: occurrence.verse, end: occurrence.verse },
            marks: range
              ? [
                  {
                    verse: occurrence.verse,
                    text: text.slice(range.start, range.end),
                    start: range.start,
                  },
                ]
              : [],
            annotation: <FocusNote lemmaId={lemmaId} occurrence={occurrence} />,
            endsOnClick: 'anywhere',
          })
        }
        className={`tw:flex tw:w-full tw:items-start tw:gap-3 tw:rounded-lg tw:px-3 tw:py-2 tw:text-start ${
          isSelected ? 'tw:bg-muted tw:ring-1 tw:ring-ring/60' : 'tw:hover:bg-muted/60'
        }`}
      >
        <span className="tw:w-20 tw:shrink-0 tw:pt-0.5 tw:text-xs tw:font-medium tw:text-muted-foreground">
          {verseRef(occurrence.verse)}
        </span>
        <span className="tw:min-w-0 tw:flex-1 tw:font-serif tw:text-sm tw:leading-6">
          {range ? (
            <>
              {text.slice(0, range.start)}
              <DraftMark text={text.slice(range.start, range.end)} />
              {text.slice(range.end)}
            </>
          ) : (
            text
          )}
          {!occurrence.word.draft && (
            <Badge variant="muted" className="tw:ms-2 tw:align-middle tw:font-sans">
              {STRINGS.notRendered}
            </Badge>
          )}
        </span>
        <HebrewForm occurrence={occurrence} />
      </button>
    </li>
  );
}

function SenseOccurrences({
  lemmaId,
  sense,
  isOnlySense,
  scope,
}: {
  lemmaId: string;
  sense: number;
  /** Whether the list is for this one sense, so it needs no heading. */
  isOnlySense: boolean;
  scope: OccurrenceScope;
}) {
  const senseData = LEXICON[lemmaId].senses[sense - 1];
  const inChapter = chapterOccurrences(lemmaId, sense);
  const elsewhere = scope === 'all' ? (senseData.elsewhere ?? []) : [];
  const count = inChapter.length + elsewhere.length;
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
        {inChapter.map((occurrence) => (
          <ChapterOccurrenceRow
            key={`${occurrence.verse}:${occurrence.index}`}
            lemmaId={lemmaId}
            sense={isOnlySense ? sense : undefined}
            occurrence={occurrence}
          />
        ))}
        {elsewhere.map((occurrence) => (
          <li key={occurrence.ref} className="tw:flex tw:items-start tw:gap-3 tw:px-3 tw:py-2">
            <span className="tw:w-20 tw:shrink-0 tw:pt-0.5 tw:text-xs tw:font-medium tw:text-muted-foreground">
              {occurrence.ref}
            </span>
            <span className="tw:min-w-0 tw:flex-1 tw:text-sm tw:leading-6">
              <span className="tw:block tw:text-muted-foreground tw:italic">
                {STRINGS.notDrafted}
              </span>
              <span className="tw:font-serif">
                <span className="tw:me-1 tw:text-xs tw:text-muted-foreground">{STRINGS.bsb}</span>
                {occurrence.text}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OccurrenceList({ lemmaId, sense }: { lemmaId: string; sense: number | undefined }) {
  const { occurrenceScope } = useExegeticalState();
  const senses =
    sense === undefined ? LEXICON[lemmaId].senses.map((_, index) => index + 1) : [sense];
  return (
    <div className="tw:mx-auto tw:max-w-[48rem] tw:space-y-2 tw:px-3 tw:py-3">
      {senses.map((number) => (
        <SenseOccurrences
          key={number}
          lemmaId={lemmaId}
          sense={number}
          isOnlySense={sense !== undefined}
          scope={occurrenceScope}
        />
      ))}
      <p className="tw:px-3 tw:pt-4 tw:text-xs tw:text-muted-foreground">{STRINGS.sampleNote}</p>
    </div>
  );
}

function ScopeToggle() {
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
      <ToggleGroupItem value="chapter">{STRINGS.chapterScope}</ToggleGroupItem>
      <ToggleGroupItem value="all">{STRINGS.allScope}</ToggleGroupItem>
    </ToggleGroup>
  );
}

/** The project window's occurrences drawer for one sense of an entry, or for all of them. */
export function occurrencesTakeover(
  lemmaId: string,
  sense: number | undefined,
  show: (takeover: EditorTakeover) => void,
): EditorTakeover {
  const senseCount = LEXICON[lemmaId].senses.length;
  // Previous and Next go through the entry's senses, as its sense cards are listed.
  const neighbour = (by: number) => {
    if (sense === undefined) return undefined;
    const target = sense + by;
    if (target < 1 || target > senseCount) return undefined;
    return () => show(occurrencesTakeover(lemmaId, target, show));
  };
  return {
    // All senses at once has no neighbours to step to.
    ...(sense !== undefined && {
      previous: {
        label: 'Previous sense',
        onSelect: neighbour(-1),
        disabledReason: 'This is the entry’s first sense',
      },
      next: {
        label: 'Next sense',
        onSelect: neighbour(1),
        disabledReason: 'This is the entry’s last sense',
      },
    }),
    owner: 'exegetical',
    cardId: cardIdFor(lemmaId, sense),
    presentation: 'drawer',
    title: STRINGS.title(LEXICON[lemmaId], sense),
    actions: <ScopeToggle />,
    openTab: { tabId: 'combined-exegetical-dictionary-tab', label: 'Dictionary' },
    content: <OccurrenceList lemmaId={lemmaId} sense={sense} />,
  };
}

export { cardIdFor as occurrencesCardId };
