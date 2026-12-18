/**
 * The cards the "This verse" tab shows under the verse in the project text for a Biblical term and
 * for a source-language word. Comments and check results use their own bets' cards.
 */
import { Badge, Button } from 'platform-bible-react';
import { Ban, BookA, CircleCheck, CircleX } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import { useDraftVerses } from '../combined-draft-verses';
import {
  findTerm,
  occurrenceStatus,
  type OccurrenceStatus,
  termScript,
  useTermsStore,
} from './biblical-terms-data';
import { Renderings } from './biblical-terms-panel';
import { DICTIONARY_TAB_ID } from './exegetical.bet';
import {
  chapterVerseRef,
  entryScript,
  LEXICON,
  wordAt,
  type WordLocation,
} from './exegetical-chapters';
import { selectWord } from './exegetical-store';

/** A verse of any chapter: the one the card is under. */
export type VerseLocation = { book: string; chapter: number; verse: number };

const STRINGS = {
  termIn: (reference: string) => `Biblical term in ${reference}`,
  renderings: 'Renderings',
  status: {
    found: 'A rendering is in this verse.',
    missing: 'No rendering of this term in this verse yet.',
    denied: 'Denied: this verse doesn’t need the term.',
  } satisfies Record<OccurrenceStatus, string>,
  wordIn: (reference: string) => `Source word in ${reference}`,
  hereAs: (gloss: string) => `Here: “${gloss}”`,
  thisVerse: 'This verse',
  openInDictionary: 'Open in Dictionary',
  sampleNote: 'Sample entry, simplified for this design.',
};

/** The card's frame: a bordered block with a small heading, as the other cards under a verse. */
function AnnotationCard({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div className="tw:space-y-2 tw:rounded-lg tw:border tw:bg-card tw:p-3 tw:text-card-foreground tw:shadow-sm">
      <div className="tw:text-xs tw:font-medium tw:text-muted-foreground">{heading}</div>
      {children}
    </div>
  );
}

function StatusLine({ status }: { status: OccurrenceStatus }) {
  const className = 'tw:size-4 tw:shrink-0';
  let icon = <CircleX className={`${className} tw:text-destructive`} />;
  if (status === 'found') icon = <CircleCheck className={`${className} tw:text-green-700`} />;
  if (status === 'denied') icon = <Ban className={`${className} tw:text-muted-foreground`} />;
  return (
    <div className="tw:flex tw:items-center tw:gap-1.5 tw:text-xs">
      {icon}
      {STRINGS.status[status]}
    </div>
  );
}

/** A Biblical term in its verse: lemma, gloss and definition, its renderings, and found status. */
export function TermAnnotation({ termId, at }: { termId: string; at: VerseLocation }) {
  const verses = useDraftVerses(at.book, at.chapter);
  const snap = useTermsStore();
  const term = findTerm(termId);
  if (!term) return undefined;
  const status = occurrenceStatus(snap, termId, at.verse, verses[at.verse - 1] ?? '');
  return (
    <AnnotationCard heading={STRINGS.termIn(chapterVerseRef(at, at.verse))}>
      <div className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-x-2">
        <span
          lang={termScript(term).lang}
          dir={termScript(term).dir}
          className="tw:text-base tw:font-semibold"
        >
          {term.lemma}
        </span>
        <span className="tw:italic">{term.transliteration}</span>
        <span className="tw:text-muted-foreground">{term.gloss}</span>
        <Badge variant="muted" className="tw:ms-auto">
          {term.category}
        </Badge>
      </div>
      <div className="tw:text-xs tw:text-muted-foreground">{term.definition}</div>
      <div className="tw:text-sm">
        <span className="tw:me-1.5 tw:text-xs tw:font-semibold">{STRINGS.renderings}</span>
        <Renderings
          renderings={snap.renderings[termId] ?? []}
          isGuessed={snap.guessedTermIds.includes(termId)}
        />
      </div>
      <StatusLine status={status} />
    </AnnotationCard>
  );
}

/**
 * A source-language word in its verse: its dictionary entry, with the sense this verse uses marked,
 * and a way to open the entry in the Dictionary tab.
 */
export function WordAnnotation({ word: location }: { word: WordLocation }) {
  const { activateTab } = useCombinedEditor();
  const word = wordAt(location);
  const entry = word?.lemmaId ? LEXICON[word.lemmaId] : undefined;
  if (!word?.lemmaId || !entry) return undefined;
  return (
    <AnnotationCard heading={STRINGS.wordIn(chapterVerseRef(location, location.verse))}>
      <div className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-x-2">
        <span
          lang={entryScript(word.lemmaId).lang}
          dir={entryScript(word.lemmaId).dir}
          className="tw:font-serif tw:text-xl"
        >
          {entry.lemma}
        </span>
        <span className="tw:italic">{entry.transliteration}</span>
        <span className="tw:text-xs tw:text-muted-foreground">{entry.partOfSpeech}</span>
        <Badge variant="secondary" className="tw:ms-auto">
          {entry.strongs}
        </Badge>
      </div>
      <div className="tw:text-xs tw:text-muted-foreground">{STRINGS.hereAs(word.gloss)}</div>
      <ol className="tw:m-0 tw:list-none tw:space-y-1 tw:p-0">
        {entry.senses.map((sense, senseIndex) => {
          const isHere = senseIndex + 1 === word.sense;
          return (
            <li
              key={sense.gloss}
              className={`tw:text-sm ${isHere ? '' : 'tw:text-muted-foreground tw:opacity-70'}`}
            >
              <span className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-2">
                {entry.senses.length > 1 && <span className="tw:text-xs">{senseIndex + 1}.</span>}
                <span className="tw:font-semibold">{sense.gloss}</span>
                {isHere && <Badge>{STRINGS.thisVerse}</Badge>}
              </span>
              {isHere && sense.definition && (
                <span className="tw:block tw:text-xs">{sense.definition}</span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
        <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.sampleNote}</span>
        <Button
          variant="outline"
          size="sm"
          className="tw:h-7 tw:px-2 tw:text-xs"
          onClick={() => {
            selectWord(location);
            activateTab(DICTIONARY_TAB_ID);
          }}
        >
          <BookA className="tw:size-3.5" />
          {STRINGS.openInDictionary}
        </Button>
      </div>
    </AnnotationCard>
  );
}
