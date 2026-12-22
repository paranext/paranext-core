/**
 * The occurrences of a sense, or of every sense of an entry, as the Exegetical research bet shows
 * them in a panel beside the project text while the project text highlights them: each occurrence
 * of the Hebrew or Greek word, with its verse of the project's draft and the rendering marked.
 * Clicking an occurrence moves the editor to it and outlines it there. All books lists every tagged
 * chapter's occurrences and a few illustrative verses, in canonical order; those in a book the
 * editor has are the highlight's matches too, so Previous and Next step across books.
 */
import { Badge, ToggleGroup, ToggleGroupItem } from 'platform-bible-react';
import { CircleCheck, CircleDashed, CircleX } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { type EditorHighlight, useCombinedEditor } from '../combined-editor.context';
import { OccurrenceSnippet } from '../combined-occurrence-snippet.component';
import {
  CollapsibleGroupHeading,
  useCollapsibleGroups,
} from '../combined-occurrences-over-list.component';
import { useDraftVerses } from '../combined-draft-verses';
import { bookInfo, COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import {
  canonicalOrder,
  type ChapterKey,
  type ChapterOccurrence,
  chapterName,
  chapterOccurrences,
  chapterVerseRef,
  entryScript,
  isSameChapter,
  LEXICON,
  parseVerseRef,
  sourceVerse,
  type VerseKey,
  type WordLocation,
} from './exegetical-chapters';
import { findPhrase } from './exegetical-hebrew.data';
import {
  type OccurrenceScope,
  setOccurrenceScope,
  useExegeticalState,
  useWordScript,
} from './exegetical-store';
import { CARD_SELECTION_CLASS_NAME, TOGGLE_SELECTION_CLASS_NAME } from '../combined-selection';

const STRINGS = {
  occurrences: 'Occurrences',
  barTitle: 'Dictionary:',
  barSense: (sense: number, gloss: string) => `sense ${sense}: ${gloss}`,
  barAllSenses: 'all senses',
  scope: 'Occurrences to show',

  allScope: 'All books',
  allScopeShort: 'All',
  senseHeading: (sense: number, gloss: string) => `${sense}. ${gloss}`,
  count: (count: number) => `${count} ${count === 1 ? 'occurrence' : 'occurrences'}`,
  notRendered: 'Not translated in the draft',
  notDrafted: 'Not drafted in this project yet',
  bsb: 'BSB',
  noOccurrences: 'No occurrences in the tagged sample verses.',
  sampleNote:
    'Sample data: only Genesis 1:1–5, 21 and 26–27, Exodus 1 and John 1 are tagged; other books show a few illustrative verses.',
  goToVerse: 'Show this verse in the project text',
  notInSketch: 'Not part of this design sketch: the editor has Genesis, Exodus and John only',
  clearSelection: 'Clear the selected occurrence',
  allSenses: 'All senses',
  translated: 'Translated in the draft',
  otherBooks: 'Other books',
  summary: '{label} · {translated}/{all} translated',
  summaryTooltip: '{translated} of {all} occurrences are translated in the draft',
};

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

const cardIdFor = (lemmaId: string, sense: number | undefined) =>
  `sense:${lemmaId}:${sense ?? 'all'}`;

/** A row's reference and text: the reference stands above the text while the list is narrow. */
const ROW_BODY_CLASS_NAME =
  'tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-0.5 tw:@min-[28rem]:flex-row tw:@min-[28rem]:gap-3';
const ROW_REFERENCE_CLASS_NAME =
  'tw:shrink-0 tw:pt-0.5 tw:text-xs tw:font-medium tw:text-muted-foreground tw:@min-[28rem]:w-20';
/** A row's reference and text side by side whatever the list's width, as over the list. */
const ROW_BODY_BESIDE_CLASS_NAME = 'tw:flex tw:min-w-0 tw:flex-1 tw:flex-row tw:gap-3';
const ROW_REFERENCE_BESIDE_CLASS_NAME =
  'tw:w-20 tw:shrink-0 tw:pt-0.5 tw:text-xs tw:font-medium tw:text-muted-foreground';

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

/**
 * A row of a list: an occurrence in a tagged chapter, or (All books) a verse elsewhere. `isLive`
 * rows are in a book the editor has, and are the highlight's matches.
 */
type ListedRow =
  | { kind: 'tagged'; place: VerseKey; occurrence: ChapterOccurrence }
  | { kind: 'elsewhere'; place: VerseKey | undefined; ref: string; text: string };

const isLive = (row: ListedRow): row is ListedRow & { place: VerseKey } =>
  !!row.place && !!bookInfo(row.place.book);

/**
 * A sense's rows: its occurrences in `chapter`, or with All books its occurrences in every tagged
 * chapter and its verses elsewhere, in canonical order.
 */
function senseRows(
  lemmaId: string,
  sense: number,
  chapter: ChapterKey,
  scope: OccurrenceScope,
): ListedRow[] {
  const tagged = chapterOccurrences(lemmaId, sense, scope === 'all' ? undefined : chapter).map(
    (occurrence): ListedRow => ({ kind: 'tagged', place: occurrence, occurrence }),
  );
  if (scope !== 'all') return tagged;
  const elsewhere = (LEXICON[lemmaId].senses[sense - 1].elsewhere ?? []).map(
    (occurrence): ListedRow => ({
      kind: 'elsewhere',
      place: parseVerseRef(occurrence.ref),
      ...occurrence,
    }),
  );
  const order = (row: ListedRow) =>
    row.place ?? { book: '', chapter: Number.MAX_SAFE_INTEGER, verse: 0 };
  return [...tagged, ...elsewhere].sort(
    (a, b) =>
      canonicalOrder(order(a), order(b)) ||
      (a.kind === 'tagged' && b.kind === 'tagged' ? a.occurrence.index - b.occurrence.index : 0),
  );
}

/**
 * The listed senses' rows, sense by sense: in the listing's chapter or every book, narrowed to one
 * book or one verse when it says so.
 */
function listedRows(
  lemmaId: string,
  sense: number | undefined,
  { chapter, scope, bookOnly, verseOnly }: OccurrencesPlace,
) {
  return listedSenses(lemmaId, sense).map((number) =>
    senseRows(lemmaId, number, chapter, scope).filter(
      (row) =>
        (!bookOnly || row.place?.book === bookOnly) &&
        (verseOnly === undefined || row.place?.verse === verseOnly),
    ),
  );
}

/** Whether an occurrence's word is translated in the draft, or not, or its verse is not drafted. */
type OccurrenceStatus = 'translated' | 'notRendered' | 'notDrafted';

function rowStatus(row: ListedRow): OccurrenceStatus {
  if (row.kind === 'elsewhere') return 'notDrafted';
  return row.occurrence.word.draft ? 'translated' : 'notRendered';
}

/**
 * A sense's occurrences (or all of an entry's senses'), as listed, and those translated in the
 * draft. The list's header and the senses' strip beside the drawer both count with it.
 */
export function occurrenceCounts(
  lemmaId: string,
  sense: number | undefined,
  place: OccurrencesPlace,
): { translated: number; all: number } {
  const rows = listedRows(lemmaId, sense, place).flat();
  return {
    translated: rows.filter((row) => rowStatus(row) === 'translated').length,
    all: rows.length,
  };
}

/** An occurrence's status, as the leading icon of its row. */
function StatusIcon({ status }: { status: OccurrenceStatus }) {
  const label = {
    translated: STRINGS.translated,
    notRendered: STRINGS.notRendered,
    notDrafted: STRINGS.notDrafted,
  }[status];
  let icon = <CircleCheck className="tw:size-4 tw:text-green-700" />;
  if (status === 'notRendered') icon = <CircleX className="tw:size-4 tw:text-destructive" />;
  if (status === 'notDrafted')
    icon = <CircleDashed className="tw:size-4 tw:text-muted-foreground" />;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="tw:flex tw:size-6 tw:shrink-0 tw:items-center tw:justify-center"
    >
      {icon}
    </span>
  );
}

/** How a list's rows show: whole verses, references beside, and statuses leading. */
type RowLook = {
  isWholeVerse: boolean;
  isReferenceBeside: boolean;
  isStatusLeading: boolean;
  /** Whether a translated occurrence shows its draft's words alone, without its verse around them. */
  isWordOnly: boolean;
  /** Whether an occurrence that isn't translated shows only its status and reference. */
  isUnfoundStatusOnly: boolean;
};

/**
 * A row the editor can go to: a click selects it as the highlight's match `index`, which moves the
 * editor to its book, chapter and verse; a click on the selected row clears the selection.
 */
function LiveRow({
  cardId,
  index,
  reference,
  aside,
  leading,
  isReferenceBeside = false,
  children,
}: {
  /** Before the reference: the occurrence's status, when statuses lead. */
  leading?: ReactNode;
  isReferenceBeside?: boolean;
  /** The card of the list the row is in: a sense, or all of an entry's senses. */
  cardId: string;
  /** The row's place among the list's live rows, as in the highlight's matches. */
  index: number;
  reference: string;
  /** Beside the reference and the text, at the row's end: the occurrence's Hebrew or Greek word. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const { highlight, selectHighlightMatch } = useCombinedEditor();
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
          isSelected ? CARD_SELECTION_CLASS_NAME : 'tw:hover:bg-muted/50'
        }`}
      >
        {leading}
        <span className={isReferenceBeside ? ROW_BODY_BESIDE_CLASS_NAME : ROW_BODY_CLASS_NAME}>
          <span
            className={
              isReferenceBeside ? ROW_REFERENCE_BESIDE_CLASS_NAME : ROW_REFERENCE_CLASS_NAME
            }
          >
            {reference}
          </span>
          {children}
        </span>
        {aside}
      </button>
    </li>
  );
}

/**
 * An occurrence in a tagged chapter: its verse of that chapter's draft, the rendering marked. Its
 * Hebrew or Greek word goes beside the row's body, not in it, so it stays at the row's end while
 * the body stacks the reference above the text.
 */
function TaggedOccurrence({
  occurrence,
  isWholeVerse,
  isWordOnly = false,
}: {
  occurrence: ChapterOccurrence;
  /** Whether the whole verse shows, rather than a few words around the occurrence. */
  isWholeVerse: boolean;
  /** Whether a translated occurrence shows its draft's words alone. */
  isWordOnly?: boolean;
}) {
  const verses = useDraftVerses(occurrence.book, occurrence.chapter);
  const text = verses[occurrence.verse - 1] ?? '';
  const range = occurrence.word.draft ? findPhrase(text, occurrence.word.draft) : undefined;
  return (
    <span className="tw:min-w-0 tw:flex-1 tw:font-serif tw:text-sm tw:leading-6">
      <OccurrenceSnippet
        text={text}
        start={range?.start}
        end={range?.end}
        wordsAround={isWholeVerse ? Number.POSITIVE_INFINITY : undefined}
        isWordOnly={isWordOnly}
      />
      {!occurrence.word.draft && (
        <Badge variant="muted" className="tw:ms-2 tw:align-middle tw:font-sans">
          {STRINGS.notRendered}
        </Badge>
      )}
    </span>
  );
}

/** A verse elsewhere, not drafted: the BSB's words. */
function ElsewhereVerse({ text }: { text: string }) {
  return (
    <span className="tw:min-w-0 tw:flex-1 tw:text-sm tw:leading-6">
      <span className="tw:block tw:text-muted-foreground tw:italic">{STRINGS.notDrafted}</span>
      <span className="tw:font-serif">
        <span className="tw:me-1 tw:text-xs tw:text-muted-foreground">{STRINGS.bsb}</span>
        {text}
      </span>
    </span>
  );
}

/** A row's chapter group, with All books: its chapter, or Other books for a verse without one. */
const groupOf = (sense: number, row: ListedRow) =>
  row.place ? `${sense}:${row.place.book} ${row.place.chapter}` : `${sense}:other`;

/** The collapsible chapter groups of a list, as `useCollapsibleGroups` keeps them. */
type Groups = ReturnType<typeof useCollapsibleGroups>;

function SenseOccurrences({
  lemmaId,
  sense,
  isOnlySense,
  rows,
  firstIndex,
  groups,
  look,
}: {
  lemmaId: string;
  sense: number;
  /** Whether the list is for this one sense, so it needs no heading. */
  isOnlySense: boolean;
  rows: readonly ListedRow[];
  /** The index of the sense's first live row among the whole list's. */
  firstIndex: number;
  /** With All books, the rows' chapter groups, under headings that collapse them. */
  groups: Groups | undefined;
  look: RowLook;
}) {
  const senseData = LEXICON[lemmaId].senses[sense - 1];
  const cardId = cardIdFor(lemmaId, isOnlySense ? sense : undefined);
  let nextIndex = firstIndex;
  return (
    <section className="tw:space-y-1">
      {!isOnlySense && (
        <h3 className="tw:flex tw:items-baseline tw:gap-2 tw:border-b tw:px-3 tw:pt-3 tw:pb-1 tw:text-sm tw:font-semibold">
          {STRINGS.senseHeading(sense, senseData.gloss)}
          <span className="tw:text-xs tw:font-normal tw:text-muted-foreground">
            {STRINGS.count(rows.length)}
          </span>
        </h3>
      )}
      {rows.length === 0 && (
        <p className="tw:px-3 tw:py-2 tw:text-sm tw:text-muted-foreground">
          {STRINGS.noOccurrences}
        </p>
      )}
      <ul>
        {rows.map((row, at) => {
          // Not translated (or not drafted), with nothing to show from the draft: its status and
          // reference alone, as in the drawer.
          const isStatusOnly = look.isUnfoundStatusOnly && rowStatus(row) !== 'translated';
          let body: ReactNode =
            row.kind === 'tagged' ? (
              <TaggedOccurrence
                occurrence={row.occurrence}
                isWholeVerse={look.isWholeVerse}
                isWordOnly={look.isWordOnly}
              />
            ) : (
              <ElsewhereVerse text={row.text} />
            );
          let aside =
            row.kind === 'tagged' ? <HebrewForm occurrence={row.occurrence} /> : undefined;
          if (isStatusOnly) {
            body = undefined;
            aside = undefined;
          }
          const leading = look.isStatusLeading ? <StatusIcon status={rowStatus(row)} /> : undefined;
          const reference =
            row.kind === 'tagged' ? chapterVerseRef(row.occurrence, row.occurrence.verse) : row.ref;
          const key =
            row.kind === 'tagged' ? `${reference}:${row.occurrence.index}` : `elsewhere:${row.ref}`;
          const group = groupOf(sense, row);
          const isFirstInGroup = !!groups && (at === 0 || groupOf(sense, rows[at - 1]) !== group);
          const heading = isFirstInGroup && (
            // Each chapter's heading collapses its occurrences, with their number beside it.
            <li key={`group:${group}`}>
              <CollapsibleGroupHeading
                label={row.place ? chapterName(row.place) : STRINGS.otherBooks}
                count={rows.filter((other) => groupOf(sense, other) === group).length}
                isExpanded={groups.isExpanded(group)}
                onToggle={() => groups.toggle(group)}
              />
            </li>
          );
          const isShown = !groups || groups.isExpanded(group);
          const index = nextIndex;
          if (isLive(row)) nextIndex += 1;
          if (!isShown) return heading;
          const rowItem = isLive(row) ? (
            <LiveRow
              key={key}
              cardId={cardId}
              index={index}
              reference={reference}
              aside={aside}
              leading={leading}
              isReferenceBeside={look.isReferenceBeside}
            >
              {body}
            </LiveRow>
          ) : (
            <li
              key={key}
              title={STRINGS.notInSketch}
              className="tw:flex tw:items-start tw:gap-3 tw:px-3 tw:py-2"
            >
              {leading}
              <span
                className={
                  look.isReferenceBeside ? ROW_BODY_BESIDE_CLASS_NAME : ROW_BODY_CLASS_NAME
                }
              >
                <span
                  className={
                    look.isReferenceBeside
                      ? ROW_REFERENCE_BESIDE_CLASS_NAME
                      : ROW_REFERENCE_CLASS_NAME
                  }
                >
                  {reference}
                </span>
                {body}
              </span>
              {aside}
            </li>
          );
          return heading ? [heading, rowItem] : rowItem;
        })}
      </ul>
    </section>
  );
}

/** The senses a list shows: the one sense, or all of the entry's. */
function listedSenses(lemmaId: string, sense: number | undefined) {
  return sense === undefined ? LEXICON[lemmaId].senses.map((_, index) => index + 1) : [sense];
}

/**
 * The occurrences of a sense, or of all of an entry's senses, grouped by sense and, with All books,
 * by chapter under headings that collapse. `isWholeVerse` shows each occurrence's whole verse, as
 * when the panel is expanded or the list is over the Dictionary's entry, where `isReferenceBeside`
 * keeps the reference beside the verse and `isStatusLeading` leads each row with its status. With a
 * `summaryContainer`, the sense and its translated count show there.
 */
export function OccurrenceList({
  lemmaId,
  sense,
  place,
  isWholeVerse = false,
  isReferenceBeside = false,
  isStatusLeading = false,
  isWordOnly = false,
  isUnfoundStatusOnly = false,
  summaryContainer,
}: {
  lemmaId: string;
  sense: number | undefined;
  /** Where the occurrences come from: the highlight's chapter, the scope, and any narrowing. */
  place: OccurrencesPlace;
  isWholeVerse?: boolean;
  isReferenceBeside?: boolean;
  isStatusLeading?: boolean;
  /** Whether translated occurrences show their draft's words alone, as in a narrow drawer. */
  isWordOnly?: boolean;
  /** Whether the others show only their status and reference, as in the drawer. */
  isUnfoundStatusOnly?: boolean;
  summaryContainer?: HTMLElement;
}) {
  const { highlight } = useCombinedEditor();
  const senses = listedSenses(lemmaId, sense);
  const rows = listedRows(lemmaId, sense, place);
  const firstIndexes = rows.map((_, at) =>
    rows.slice(0, at).reduce((sum, senseRowList) => sum + senseRowList.filter(isLive).length, 0),
  );
  // With All books, reaching an occurrence in a collapsed chapter (a step, or a click in the text)
  // expands it.
  const selectedMatch =
    highlight?.owner === 'exegetical' && highlight.cardId === cardIdFor(lemmaId, sense)
      ? highlight.selectedMatch
      : undefined;
  const groups = useCollapsibleGroups(selectedMatch);
  let selectedGroup: string | undefined;
  if (selectedMatch !== undefined)
    senses.forEach((number, at) => {
      const row = rows[at].filter(isLive)[selectedMatch - firstIndexes[at]];
      if (row) selectedGroup = groupOf(number, row);
    });
  groups.setSelectedGroup(selectedGroup);
  const counts = occurrenceCounts(lemmaId, sense, place);
  const summary = (
    <p
      title={fill(STRINGS.summaryTooltip, counts)}
      className="tw:m-0 tw:truncate tw:text-xs tw:text-muted-foreground tw:tabular-nums"
    >
      {fill(STRINGS.summary, {
        label:
          sense === undefined
            ? STRINGS.allSenses
            : (LEXICON[lemmaId].senses[sense - 1]?.gloss ?? ''),
        ...counts,
      })}
    </p>
  );
  const look = {
    isWholeVerse,
    isReferenceBeside,
    isStatusLeading,
    isWordOnly,
    isUnfoundStatusOnly,
  };
  return (
    <div className="tw:@container tw:mx-auto tw:max-w-[48rem] tw:space-y-2 tw:px-3 tw:py-3">
      {summaryContainer && createPortal(summary, summaryContainer)}
      {senses.map((number, at) => (
        <SenseOccurrences
          key={number}
          lemmaId={lemmaId}
          sense={number}
          isOnlySense={sense !== undefined}
          rows={rows[at]}
          firstIndex={firstIndexes[at]}
          groups={place.scope === 'all' ? groups : undefined}
          look={look}
        />
      ))}
      <p className="tw:px-3 tw:pt-4 tw:text-xs tw:text-muted-foreground">{STRINGS.sampleNote}</p>
    </div>
  );
}

/**
 * A chapter or All books, as an occurrences panel's header has it ("GEN 1 | All"): the occurrences
 * its list shows. The Dictionary and Biblical terms both use it.
 */
export function ChapterScopeToggle({
  chapter,
  value,
  onChange,
}: {
  /** The chapter the occurrences show in while it is chosen. */
  chapter: ChapterKey;
  value: OccurrenceScope;
  onChange: (value: OccurrenceScope) => void;
}) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      aria-label={STRINGS.scope}
      className="tw:shrink-0"
      value={value}
      onValueChange={(next) => {
        if (next === 'chapter' || next === 'all') onChange(next);
      }}
    >
      <ToggleGroupItem
        className={`tw:h-7 tw:px-2 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
        value="chapter"
      >
        {/* The compact reference ("GEN 1"), so the panel's header keeps to one line. */}
        {`${chapter.book} ${chapter.chapter}`}
      </ToggleGroupItem>
      <ToggleGroupItem
        className={`tw:h-7 tw:px-2 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
        value="all"
        aria-label={STRINGS.allScope}
        title={STRINGS.allScope}
      >
        {/* Short, so the panel's header keeps "Occurrences" whole at its narrowest. */}
        {STRINGS.allScopeShort}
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

/**
 * The heading over the occurrences, with the editor's chapter | All books toggle at its end. The
 * sense listed shows in the editor's bar title and as the selected sense in the Dictionary tab.
 */
export function OccurrencesHeader() {
  return <OccurrencesHeading toggle={<ScopeToggle />} />;
}

/** The editor's chapter or All books: the occurrences the Dictionary's list shows. */
export function ScopeToggle() {
  const { occurrenceScope } = useExegeticalState();
  const { location } = useCombinedEditor();
  return (
    <ChapterScopeToggle
      chapter={{ book: location.book, chapter: location.chapter }}
      value={occurrenceScope}
      onChange={setOccurrenceScope}
    />
  );
}

/** "Occurrences", with a toggle at the header's end. */
export function OccurrencesHeading({ toggle }: { toggle: ReactNode }) {
  return (
    // Narrow, the heading shrinks and ends in an ellipsis; the toggle stays whole beside it.
    <span className="tw:flex tw:min-w-0 tw:items-center tw:gap-2">
      <span className="tw:min-w-0 tw:flex-1 tw:truncate" title={STRINGS.occurrences}>
        {STRINGS.occurrences}
      </span>
      <span className="tw:flex tw:shrink-0">{toggle}</span>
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
        <span lang={lang} dir={dir} className="tw:font-semibold tw:whitespace-nowrap">
          {entry.lemma}
        </span>
      )}
      {script !== 'original' && (
        <span className="tw:font-semibold tw:whitespace-nowrap tw:italic">
          {entry.transliteration}
        </span>
      )}
    </>
  );
}

/**
 * The entry and its sense (or all senses), as the occurrences over the Dictionary's entry title
 * them: the word, then the sense's gloss.
 */
export function OccurrencesTitle({
  lemmaId,
  sense,
}: {
  lemmaId: string;
  sense: number | undefined;
}) {
  const gloss = sense === undefined ? undefined : LEXICON[lemmaId].senses[sense - 1]?.gloss;
  return (
    <span className="tw:flex tw:min-w-0 tw:flex-wrap tw:items-baseline tw:gap-x-2">
      <BarWord lemmaId={lemmaId} />
      <span className="tw:min-w-0 tw:text-muted-foreground">
        {sense === undefined || gloss === undefined
          ? STRINGS.allSenses
          : STRINGS.barSense(sense, gloss)}
      </span>
    </span>
  );
}

/** The different words the draft renders a sense's listed occurrences with. */
export function occurrenceRenderings(
  lemmaId: string,
  sense: number | undefined,
  place: OccurrencesPlace,
): string[] {
  const words = listedRows(lemmaId, sense, place)
    .flat()
    .flatMap((row) =>
      row.kind === 'tagged' && row.occurrence.word.draft ? [row.occurrence.word.draft.text] : [],
    );
  return [...new Set(words)];
}

function barTitle(lemmaId: string, sense: number | undefined) {
  const entry = LEXICON[lemmaId];
  const gloss = sense === undefined ? undefined : entry.senses[sense - 1]?.gloss;
  // As `BarLabelled`'s: where the bar is narrow, the parts wrap to further lines rather than run
  // under the bar's buttons.
  return (
    <span className="tw:flex tw:min-w-0 tw:flex-wrap tw:items-baseline tw:gap-x-1.5">
      <span className="tw:font-normal">{STRINGS.barTitle}</span>
      <BarWord lemmaId={lemmaId} />
      <span className="tw:min-w-0 tw:font-normal tw:text-muted-foreground">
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
 * Where a list's occurrences come from: the chapter, or every book (`scope` all), narrowed to one
 * book or one verse by the drawer's scope.
 */
export type OccurrencesPlace = {
  chapter: ChapterKey;
  scope: OccurrenceScope;
  /** With every book, only this book's occurrences. */
  bookOnly?: string;
  /** Only this verse's occurrences, in the chapter. */
  verseOnly?: number;
};

/** Where a list's occurrences come from, the drafts, and how the highlight works. */
export type OccurrencesListing = OccurrencesPlace & {
  versesOf: (book: string, chapter: number) => readonly string[];
  /** Whether a click on an occurrence in the project text selects it. */
  areMatchesClickable?: boolean;
};

/**
 * The project text's highlight of one sense's occurrences, or of all of an entry's senses: in the
 * editor's chapter, or with All books in every book the editor has, in the list's order. The
 * rendering of each is marked in its chapter's draft. The Dictionary tab lists them in its panel
 * while it shows.
 *
 * No match starts selected, so the project text is not dimmed until the user picks an occurrence in
 * the list or steps to one with the bar's Previous and Next. The panel's header has the chapter |
 * All books toggle.
 */
export function occurrencesHighlight(
  lemmaId: string,
  sense: number | undefined,
  listing: OccurrencesListing,
): EditorHighlight {
  const { chapter, scope, versesOf, areMatchesClickable = false } = listing;
  const isAcrossBooks = scope === 'all';
  const matches = listedRows(lemmaId, sense, listing)
    .flat()
    .filter(isLive)
    .map((row) => {
      const { place } = row;
      const where = isAcrossBooks ? { book: place.book, chapter: place.chapter } : {};
      if (row.kind !== 'tagged' || !row.occurrence.word.draft)
        return { verse: place.verse, ...where };
      const text = versesOf(place.book, place.chapter)[place.verse - 1] ?? '';
      const range = findPhrase(text, row.occurrence.word.draft);
      return range
        ? {
            verse: place.verse,
            text: text.slice(range.start, range.end),
            start: range.start,
            ...where,
          }
        : { verse: place.verse, ...where };
    });
  return {
    owner: 'exegetical',
    cardId: cardIdFor(lemmaId, sense),
    title: barTitle(lemmaId, sense),
    openTab: { tabId: 'combined-exegetical-dictionary-tab', label: 'Dictionary' },
    matches,
    // Genesis 1 is the editor's default chapter for a highlight; All books names each match's.
    ...(isAcrossBooks || isSameChapter(chapter, { book: COMBINED_BOOK, chapter: COMBINED_CHAPTER })
      ? {}
      : { book: chapter.book, chapter: chapter.chapter }),
    isUndimmedUntilSelected: true,
    stepsThroughMatches: true,
    areMatchesClickable,
  };
}

export { cardIdFor as occurrencesCardId };
