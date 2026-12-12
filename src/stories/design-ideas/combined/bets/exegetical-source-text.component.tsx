/**
 * Column 1 of the Exegetical research bet: the Source Language Tools in Model text's place. The
 * Hebrew of Genesis 1 word by word with a gloss under each word, the Berean Standard Bible beside
 * it, or either one alone. Clicking a word, in the Hebrew or in the English, opens its entry in the
 * Dictionary tab.
 */
import { ToggleGroup, ToggleGroupItem } from 'platform-bible-react';
import { Fragment, useState } from 'react';
import { verseRef } from '../combined-text.data';
import {
  type HebrewWord,
  LEXICON,
  SOURCE_VERSES,
  type SourceVerse,
  splitByPhrases,
} from './exegetical-hebrew.data';
import { selectWord, useExegeticalState } from './exegetical-store';

const STRINGS = {
  show: 'Show',
  source: 'Hebrew',
  both: 'Both',
  english: 'BSB+',
  textNames: 'MACULA Hebrew (WLC) · Berean Standard Bible',
  sampleNote: 'Sample data: Genesis 1:1–5, 21 and 26–27',
  versesSkipped: '…',
  noEntry: 'no dictionary entry',
  wordTitle: (word: HebrewWord) => {
    const entry = word.lemmaId ? LEXICON[word.lemmaId] : undefined;
    if (!entry) return `${word.text} — ${word.gloss} (${STRINGS.noEntry})`;
    return `${entry.lemma} ${entry.transliteration} — ${entry.senses[word.sense - 1]?.gloss ?? word.gloss}`;
  },
};

type Shown = 'source' | 'both' | 'english';

const SELECTED_WORD_CLASS = 'tw:bg-accent tw:text-accent-foreground tw:ring-1 tw:ring-ring';

function HebrewLine({
  verse,
  selectedIndex,
}: {
  verse: SourceVerse;
  selectedIndex: number | undefined;
}) {
  return (
    <div dir="rtl" lang="he" className="tw:flex tw:flex-wrap tw:gap-x-1 tw:gap-y-2">
      {verse.words.map((word, index) => (
        <button
          // Words are fixed sample data; a verse can use the same word twice.
          // eslint-disable-next-line react/no-array-index-key
          key={index}
          type="button"
          title={STRINGS.wordTitle(word)}
          aria-pressed={selectedIndex === index}
          onClick={() => selectWord({ verse: verse.verse, index })}
          className={`tw:flex tw:flex-col tw:items-center tw:rounded-md tw:px-1 tw:py-0.5 tw:hover:bg-muted ${
            selectedIndex === index ? SELECTED_WORD_CLASS : ''
          }`}
        >
          <span
            className={`tw:font-serif tw:text-xl tw:leading-8 ${word.lemmaId ? '' : 'tw:text-muted-foreground'}`}
          >
            {word.text}
          </span>
          <span dir="ltr" className="tw:text-[0.7rem] tw:leading-4 tw:text-muted-foreground">
            {word.gloss}
          </span>
        </button>
      ))}
    </div>
  );
}

/** The verse in English; each word translated from the Hebrew is clickable. */
function EnglishLine({
  verse,
  selectedIndex,
}: {
  verse: SourceVerse;
  selectedIndex: number | undefined;
}) {
  const runs = splitByPhrases(
    verse.english,
    verse.words.flatMap((word, index) =>
      word.english ? [{ phrase: word.english, id: index }] : [],
    ),
  );
  return (
    <p className="tw:font-serif tw:text-sm tw:leading-6">
      {runs.map((run) =>
        run.id === undefined ? (
          <Fragment key={run.start}>{run.text}</Fragment>
        ) : (
          <button
            key={run.start}
            type="button"
            title={STRINGS.wordTitle(verse.words[run.id])}
            onClick={() =>
              run.id !== undefined && selectWord({ verse: verse.verse, index: run.id })
            }
            className={`tw:rounded-sm tw:underline tw:decoration-muted-foreground/60 tw:decoration-dotted tw:underline-offset-4 tw:hover:bg-muted ${
              selectedIndex === run.id ? SELECTED_WORD_CLASS : ''
            }`}
          >
            {run.text}
          </button>
        ),
      )}
    </p>
  );
}

export function ExegeticalSourceTextPanel() {
  const [shown, setShown] = useState<Shown>('both');
  const { selectedWord } = useExegeticalState();
  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      <div className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-b tw:px-2 tw:py-1.5">
        <ToggleGroup
          type="single"
          size="sm"
          variant="outline"
          aria-label={STRINGS.show}
          value={shown}
          onValueChange={(value) => {
            if (value === 'source' || value === 'both' || value === 'english') setShown(value);
          }}
        >
          <ToggleGroupItem value="source">{STRINGS.source}</ToggleGroupItem>
          <ToggleGroupItem value="both">{STRINGS.both}</ToggleGroupItem>
          <ToggleGroupItem value="english">{STRINGS.english}</ToggleGroupItem>
        </ToggleGroup>
        <span className="tw:min-w-0 tw:truncate tw:text-xs tw:text-muted-foreground">
          {STRINGS.textNames}
        </span>
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:space-y-4 tw:overflow-y-auto tw:px-3 tw:py-3">
        <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.sampleNote}</p>
        {SOURCE_VERSES.map((verse, position) => {
          const selectedIndex =
            selectedWord?.verse === verse.verse ? selectedWord.index : undefined;
          const isAfterGap = position > 0 && SOURCE_VERSES[position - 1].verse !== verse.verse - 1;
          return (
            <Fragment key={verse.verse}>
              {isAfterGap && (
                <p className="tw:text-center tw:text-muted-foreground">{STRINGS.versesSkipped}</p>
              )}
              <section className="tw:space-y-1.5">
                <h4 className="tw:text-xs tw:font-medium tw:text-muted-foreground">
                  {verseRef(verse.verse)}
                </h4>
                {shown !== 'english' && <HebrewLine verse={verse} selectedIndex={selectedIndex} />}
                {shown !== 'source' && <EnglishLine verse={verse} selectedIndex={selectedIndex} />}
              </section>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
