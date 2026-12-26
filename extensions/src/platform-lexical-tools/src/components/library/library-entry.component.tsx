import { useEffect, useRef } from 'react';
import type {
  LibraryDomainKey,
  LibraryEntry,
  LibraryOccurrenceSelector,
} from 'platform-lexical-tools';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import { useRunWhenVisible, useViewVisibility } from 'platform-bible-react';
import { LanguageStrings } from 'platform-bible-utils';
import { DefinitionText, EntryLinkClickHandler } from '../dictionary/definition-text.component';
import {
  LibraryFocusVerse,
  LibraryHighlight,
  LibraryMeaningCard,
  LemmaList,
  LemmaRow,
} from './library-meaning.component';
import {
  libraryString,
  SDBG_COPYRIGHT_KEY,
  SDBH_COPYRIGHT_KEY,
} from '../../utils/library-ui.utils';

export type LibraryEntryViewProps = {
  entry: LibraryEntry;
  /** The meaning a word occurrence uses, outlined and scrolled to */
  highlight: LibraryHighlight | undefined;
  /**
   * The verse the Library follows, in the dictionary's versification; Power mode shows the
   * contextual meanings that occur in it. `undefined` until the verse has been converted.
   */
  focusVerse: LibraryFocusVerse | undefined;
  /** The verse in focus, as the interface shows it */
  focusReference: string;
  /** The domain whose list the entry was opened from: its meanings are outlined and scrolled to */
  domain?: LibraryDomainKey;
  localizedStrings: LanguageStrings;
  onEntryLinkClick: EntryLinkClickHandler;
  /** Lists the entries in a domain */
  onDomainClick: (domain: LibraryDomainKey) => void;
  /**
   * Goes to a verse. For a verse in an entry's occurrence list, also names the occurrence, so its
   * words can be pointed out
   */
  onSelectOccurrence: (
    verseRef: SerializedVerseRef,
    occurrence?: LibraryOccurrenceSelector,
  ) => void;
};

/** A whole dictionary entry: headword, base forms with their meaning cards, notes and copyright */
export function LibraryEntryView({
  entry,
  highlight,
  focusVerse,
  focusReference,
  domain,
  localizedStrings,
  onEntryLinkClick,
  onDomainClick,
  onSelectOccurrence,
}: LibraryEntryViewProps) {
  // ref.current expects null and not undefined when we pass it to the div
  // eslint-disable-next-line no-null/no-null
  const containerRef = useRef<HTMLDivElement>(null);
  const isViewVisible = useViewVisibility();

  // Hidden case: a word can be handed over while this tab is still hidden (the Library is raised
  // after the word arrives), and scrolling does nothing in a hidden pane, so the scroll waits for
  // the tab to be shown. Only the latest entry's scroll matters, which is what the hook keeps.
  const scrollToMeaningUsedHere = useRunWhenVisible(isViewVisible, () => {
    const container = containerRef.current;
    if (!container) return;
    // Coming from a domain's list, the first meaning in that domain; otherwise the meaning used here
    const target =
      container.querySelector<HTMLElement>('[data-in-domain]') ??
      [...container.querySelectorAll<HTMLElement>('[data-used-here]')].at(-1);
    if (target) target.scrollIntoView({ block: 'center' });
    else container.scrollTo({ top: 0 });
  });
  useEffect(() => {
    scrollToMeaningUsedHere();
  }, [entry, highlight, domain, scrollToMeaningUsedHere]);

  const language = entry.lexicon === 'SDBG' ? 'grc' : 'hbo';
  const copyright =
    localizedStrings[entry.lexicon === 'SDBG' ? SDBG_COPYRIGHT_KEY : SDBH_COPYRIGHT_KEY];

  return (
    <div ref={containerRef} className="tw:flex tw:flex-col tw:gap-3 tw:p-3">
      <header className="tw:flex tw:flex-col tw:gap-1">
        <div className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-3">
          <h2 className="tw:text-3xl tw:font-normal" dir="auto" lang={language}>
            {entry.lemma}
          </h2>
          {entry.alternativeLemmas.length > 0 && (
            // Alternate forms of the lemma, beside it and smaller
            <span className="tw:text-xl tw:text-muted-foreground">
              <LemmaList lemmas={entry.alternativeLemmas} lexicon={entry.lexicon} />
            </span>
          )}
          {entry.strongs.length > 0 && (
            <span className="tw:text-xs tw:text-muted-foreground">{entry.strongs.join(', ')}</span>
          )}
        </div>
      </header>

      {entry.forms.map((form, formIndex) => (
        // Base forms keep their dictionary order and are never reordered
        // eslint-disable-next-line react/no-array-index-key
        <section key={formIndex} className="tw:flex tw:flex-col tw:gap-2">
          <div className="tw:text-sm tw:italic tw:text-muted-foreground">
            {form.partsOfSpeech.join(', ')}
          </div>
          {form.meanings.map((meaning) => (
            <LibraryMeaningCard
              // Remount when the highlight changes, so the contextual meanings fold accordingly
              key={`${meaning.id}:${highlight?.lexicalMeaningId}:${highlight?.contextualMeaningId}:${domain?.kind}:${domain?.code}:${domain?.label}`}
              meaning={meaning}
              localizedStrings={localizedStrings}
              lexicon={entry.lexicon}
              highlight={highlight}
              focusVerse={focusVerse}
              focusReference={focusReference}
              domain={domain}
              onEntryLinkClick={onEntryLinkClick}
              onDomainClick={onDomainClick}
              onSelectOccurrence={onSelectOccurrence}
            />
          ))}
          <LemmaRow
            label={libraryString(localizedStrings, 'relatedLemmas')}
            lemmas={form.relatedLemmas}
            lexicon={entry.lexicon}
            localizedStrings={localizedStrings}
            onEntryLinkClick={onEntryLinkClick}
          />
          <LemmaRow
            label={libraryString(localizedStrings, 'relatedNames')}
            lemmas={form.relatedNames}
            lexicon={entry.lexicon}
            localizedStrings={localizedStrings}
            onEntryLinkClick={onEntryLinkClick}
          />
        </section>
      ))}

      {entry.notes.length > 0 && (
        <section className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
          <h3 className="tw:font-semibold">{libraryString(localizedStrings, 'notes')}</h3>
          {entry.notes.map((note) => (
            <p key={note.caller}>
              <sup className="tw:me-1">{note.caller}</sup>
              <DefinitionText
                definition={note.text}
                onEntryLinkClick={onEntryLinkClick}
                onScriptureLinkClick={onSelectOccurrence}
              />
            </p>
          ))}
        </section>
      )}

      <footer className="tw:text-xs tw:text-muted-foreground">
        {entry.authors.length > 0 && <div>{entry.authors.join(', ')}</div>}
        {copyright && <div>{copyright}</div>}
      </footer>
    </div>
  );
}
