import { Fragment, useState } from 'react';
import type {
  LibraryDomain,
  LibraryDomainKey,
  LibraryDomainKind,
  LibraryLexicon,
  LibraryMeaning,
  LibraryOccurrence,
  LibraryOccurrenceSelector,
} from 'platform-lexical-tools';
import { Canon, type SerializedVerseRef } from '@sillsdev/scripture';
import { Badge, Button } from 'platform-bible-react';
import { formatScrRef, LanguageStrings } from 'platform-bible-utils';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { DefinitionText, EntryLinkClickHandler } from '../dictionary/definition-text.component';
import { libraryCountString, libraryString, LibraryStringName } from '../../utils/library-ui.utils';
import {
  DOMAIN_KIND_BORDER_CLASSES,
  DOMAIN_KIND_CLASSES,
  isMeaningInDomain,
} from '../../utils/domain-label.utils';
import { groupOccurrences } from '../../utils/occurrence-groups.utils';

/** A list of lemmas longer than this is folded behind a link */
const LONG_LEMMA_LIST = 6;

/** How many occurrences a list shows before "Show more" */
const OCCURRENCE_PAGE = 100;

/** The name of each kind of domain */
const DOMAIN_KIND_NAMES: { [kind in LibraryDomainKind]: LibraryStringName } = {
  lexical: 'domainKind_lexical',
  contextual: 'domainKind_contextual',
};

/** The label of each kind of contextual meaning */
const CONTEXTUAL_KIND_NAMES: { [kind in LibraryMeaning['kind']]: LibraryStringName } = {
  CON: 'kind_CON',
  VAL: 'kind_VAL',
  COL: 'kind_COL',
  // Only contextual meanings are labelled; a lexical meaning never reaches the label
  LEX: 'kind_CON',
};

/** The meaning a word occurrence uses, to outline it */
export type LibraryHighlight = { lexicalMeaningId?: string; contextualMeaningId?: string };

/** The verse the Library follows, in the dictionary's versification */
export type LibraryFocusVerse = { book: string; chapter: number; verse: number };

function occursIn(meaning: LibraryMeaning, focus: LibraryFocusVerse | undefined): boolean {
  if (!focus) return false;
  return meaning.occurrences.some(
    (occurrence) =>
      occurrence.book === focus.book &&
      occurrence.chapter === focus.chapter &&
      occurrence.verse === focus.verse,
  );
}

type SharedProps = {
  localizedStrings: LanguageStrings;
  /** The lexicon the meaning belongs to, for its lemma and domain links */
  lexicon: LibraryLexicon;
  highlight: LibraryHighlight | undefined;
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

function toVerseRef(occurrence: LibraryOccurrence): SerializedVerseRef {
  return { book: occurrence.book, chapterNum: occurrence.chapter, verseNum: occurrence.verse };
}

/** A toggle that folds a section open and shut */
function FoldButton({
  isOpen,
  onToggle,
  children,
}: {
  isOpen: boolean;
  onToggle: () => void;
  children: string;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="tw:h-auto tw:gap-1 tw:px-1 tw:py-0.5 tw:text-muted-foreground"
      aria-expanded={isOpen}
      onClick={onToggle}
    >
      {isOpen ? <ChevronDown className="tw:size-3" /> : <ChevronRight className="tw:size-3" />}
      {children}
    </Button>
  );
}

/**
 * A reference in the occurrence list that opens its verse. Its text is as much of the reference as
 * it alone stands for: the book, chapter and verse for a book's first verse, the chapter and verse
 * for a chapter's first verse, otherwise the verse number. It is named by the full reference.
 */
function OccurrenceLink({
  occurrence,
  meaningId,
  lexicon,
  label,
  onSelect,
}: {
  occurrence: LibraryOccurrence;
  /** The meaning that occurs, so its words can be pointed out */
  meaningId: string;
  lexicon: LibraryLexicon;
  label: string;
  onSelect: SharedProps['onSelectOccurrence'];
}) {
  const verseRef = toVerseRef(occurrence);
  return (
    <>
      <button
        type="button"
        className="tw:cursor-pointer tw:text-primary tw:underline-offset-2 tw:hover:underline"
        aria-label={formatScrRef(verseRef, 'English')}
        onClick={() =>
          onSelect(verseRef, {
            lexicon,
            meaningId,
            book: occurrence.book,
            chapter: occurrence.chapter,
            verse: occurrence.verse,
          })
        }
      >
        {label}
      </button>
      {occurrence.noteCaller && <sup>{occurrence.noteCaller}</sup>}
    </>
  );
}

/** The verses a meaning occurs in, folded; each verse number opens its verse */
function OccurrenceList({
  localizedStrings,
  lexicon,
  meaning,
  onSelectOccurrence,
}: Pick<SharedProps, 'localizedStrings' | 'lexicon' | 'onSelectOccurrence'> & {
  meaning: LibraryMeaning;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [shown, setShown] = useState(OCCURRENCE_PAGE);
  if (meaning.occurrenceCount === 0 && meaning.occurrences.length === 0) return undefined;
  const remaining = meaning.occurrences.length - shown;
  return (
    <div>
      <FoldButton isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)}>
        {libraryCountString(localizedStrings, 'occurrences', meaning.occurrenceCount)}
      </FoldButton>
      {isOpen && (
        <div className="tw:ps-5 tw:text-sm">
          {groupOccurrences(meaning.occurrences.slice(0, shown)).map((book, bookIndex) => (
            // Keyed by its first verse: a book or chapter can come back after another when the
            // occurrences are out of order
            <Fragment
              key={`${book.book} ${book.chapters[0].chapter}:${book.chapters[0].runs[0].first.verse}`}
            >
              {bookIndex > 0 && '; '}
              {book.chapters.map((chapter, chapterIndex) => (
                <Fragment key={`${chapter.chapter}:${chapter.runs[0].first.verse}`}>
                  {chapterIndex > 0 && '; '}
                  {chapter.runs.map((run, runIndex) => {
                    let firstLabel = `${run.first.verse}`;
                    if (runIndex === 0) firstLabel = `${chapter.chapter}:${firstLabel}`;
                    if (runIndex === 0 && chapterIndex === 0)
                      firstLabel = `${Canon.bookIdToEnglishName(book.book)} ${firstLabel}`;
                    return (
                      <Fragment key={run.first.verse}>
                        {runIndex > 0 && ', '}
                        <OccurrenceLink
                          occurrence={run.first}
                          meaningId={meaning.id}
                          lexicon={lexicon}
                          label={firstLabel}
                          onSelect={onSelectOccurrence}
                        />
                        {run.last && (
                          <>
                            –
                            <OccurrenceLink
                              occurrence={run.last}
                              meaningId={meaning.id}
                              lexicon={lexicon}
                              label={`${run.last.verse}`}
                              onSelect={onSelectOccurrence}
                            />
                          </>
                        )}
                      </Fragment>
                    );
                  })}
                </Fragment>
              ))}
            </Fragment>
          ))}
          {remaining > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="tw:ms-2 tw:h-auto tw:p-0"
              onClick={() => setShown(shown + OCCURRENCE_PAGE)}
            >
              {libraryString(localizedStrings, 'showMore', {
                count: Math.min(remaining, OCCURRENCE_PAGE),
              })}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Hebrew or Greek lemmas separated by commas, each a link to its entry where `onEntryLinkClick` is
 * given. Each lemma is a run of its own text direction; the comma and space between two lemmas
 * stand outside the runs, so the surrounding line's direction places them. Inside a right-to-left
 * run they would land on the wrong side of the word, and the space at the run's edge would be
 * lost.
 */
export function LemmaList({
  lemmas,
  lexicon,
  onEntryLinkClick,
}: {
  lemmas: string[];
  lexicon: string;
  onEntryLinkClick?: EntryLinkClickHandler;
}) {
  return lemmas.map((lemma, index) => (
    <Fragment key={lemma}>
      {index > 0 && ', '}
      <span dir="auto" lang={lexicon === 'SDBG' ? 'grc' : 'hbo'}>
        {onEntryLinkClick ? (
          <DefinitionText
            definition={`{L:${lemma}<${lexicon}:${lemma}>}`}
            onEntryLinkClick={onEntryLinkClick}
          />
        ) : (
          lemma
        )}
      </span>
    </Fragment>
  ));
}

/**
 * A labelled row of lemmas (synonyms, collocations …), each a link to its entry where it has one. A
 * long list is folded behind a link that opens it.
 */
export function LemmaRow({
  label,
  lemmas,
  lexicon,
  localizedStrings,
  areSourceLanguageWords = true,
  onEntryLinkClick,
}: {
  label: string;
  lemmas: string[];
  lexicon: string;
  localizedStrings: LanguageStrings;
  /** False for descriptions in the interface's language, such as forms ("verb qal participle") */
  areSourceLanguageWords?: boolean;
  onEntryLinkClick?: EntryLinkClickHandler;
}) {
  const [isOpen, setIsOpen] = useState(false);
  if (lemmas.length === 0) return undefined;
  const isLong = lemmas.length > LONG_LEMMA_LIST;
  const toggle = isLong && (
    <button
      type="button"
      aria-expanded={isOpen}
      className="tw:cursor-pointer tw:text-primary tw:underline-offset-2 tw:hover:underline"
      onClick={() => setIsOpen((wasOpen) => !wasOpen)}
    >
      {isOpen
        ? libraryString(localizedStrings, 'hideLemmas')
        : libraryString(localizedStrings, 'showLemmas', { count: lemmas.length })}
    </button>
  );
  return (
    <div className="tw:text-sm">
      <span className="tw:text-muted-foreground">{label}: </span>
      {(!isLong || isOpen) &&
        (areSourceLanguageWords ? (
          <LemmaList lemmas={lemmas} lexicon={lexicon} onEntryLinkClick={onEntryLinkClick} />
        ) : (
          lemmas.join(', ')
        ))}
      {isOpen && ' '}
      {toggle}
    </div>
  );
}

/** A meaning's domains of one kind, each a link to the entries in it */
function DomainLinks({
  domains,
  kind,
  lexicon,
  localizedStrings,
  onDomainClick,
}: Pick<SharedProps, 'lexicon' | 'localizedStrings' | 'onDomainClick'> & {
  domains: LibraryDomain[];
  kind: LibraryDomainKind;
}) {
  const tooltip = libraryString(localizedStrings, 'domainLinkTooltip', {
    kind: libraryString(localizedStrings, DOMAIN_KIND_NAMES[kind]),
  });
  const lexicalTooltip = libraryString(localizedStrings, 'domainLinkTooltip', {
    kind: libraryString(localizedStrings, DOMAIN_KIND_NAMES.lexical),
  });
  // A lexical domain above another of the meaning's domains is already shown as that one's path
  const shown =
    kind === 'lexical'
      ? domains.filter(
          ({ code }) =>
            !code ||
            !domains.some(
              (other) => other.code.length > code.length && other.code.startsWith(code),
            ),
        )
      : domains;
  return (
    <>
      {shown.map((domain, index) => (
        // A meaning lists each domain once
        <span key={`${domain.code}:${domain.label}`}>
          {index > 0 && ' · '}
          <button
            type="button"
            className={`tw:cursor-pointer tw:underline-offset-2 tw:hover:underline ${DOMAIN_KIND_CLASSES[kind]}`}
            title={tooltip}
            onClick={() => onDomainClick({ lexicon, kind, code: domain.code, label: domain.label })}
          >
            {domain.label}
          </button>
          {/* The lexical domain an SDBH event domain applies to: "Engage > Relatives" */}
          {domain.parentLabel && ' > '}
          {domain.parentLabel && domain.parentCode && (
            <button
              type="button"
              className={`tw:cursor-pointer tw:underline-offset-2 tw:hover:underline ${DOMAIN_KIND_CLASSES.lexical}`}
              title={lexicalTooltip}
              onClick={() =>
                onDomainClick({
                  lexicon,
                  kind: 'lexical',
                  code: domain.parentCode ?? '',
                  label: domain.parentLabel ?? '',
                })
              }
            >
              {domain.parentLabel}
            </button>
          )}
          {domain.parentLabel && !domain.parentCode && domain.parentLabel}
        </span>
      ))}
    </>
  );
}

/** The parts of a meaning shown both on a lexical meaning's card and on a contextual meaning */
function MeaningBody({
  meaning,
  localizedStrings,
  lexicon,
  onEntryLinkClick,
  onDomainClick,
  onSelectOccurrence,
}: Omit<SharedProps, 'highlight'> & { meaning: LibraryMeaning }) {
  // A lexical meaning's own domains are lexical domains, and its core domains contextual ones; a
  // contextual meaning's domains are contextual domains
  const ownDomainKind: LibraryDomainKind = meaning.kind === 'LEX' ? 'lexical' : 'contextual';
  const domainLinksProps = { lexicon, localizedStrings, onDomainClick };
  return (
    <>
      {/* First, because the meaning depends on them */}
      <LemmaRow
        label={libraryString(localizedStrings, 'collocations')}
        lemmas={meaning.collocations}
        lexicon={lexicon}
        localizedStrings={localizedStrings}
      />
      {meaning.glosses.length > 0 && (
        <div className="tw:font-semibold">
          {meaning.glosses.map((gloss, index) => (
            // Glosses can repeat across meanings but not within one
            <span key={gloss}>
              {index > 0 && ', '}
              <DefinitionText definition={gloss} onEntryLinkClick={onEntryLinkClick} />
            </span>
          ))}
        </div>
      )}
      {meaning.definition && (
        <div>
          <DefinitionText
            definition={meaning.definition}
            onEntryLinkClick={onEntryLinkClick}
            onScriptureLinkClick={onSelectOccurrence}
          />
        </div>
      )}
      {meaning.longDefinition && (
        <div className="tw:text-sm">
          <DefinitionText
            definition={meaning.longDefinition}
            onEntryLinkClick={onEntryLinkClick}
            onScriptureLinkClick={onSelectOccurrence}
          />
        </div>
      )}
      {meaning.comment && (
        <div className="tw:text-sm tw:text-muted-foreground">
          <DefinitionText
            definition={meaning.comment}
            onEntryLinkClick={onEntryLinkClick}
            onScriptureLinkClick={onSelectOccurrence}
          />
        </div>
      )}
      {(meaning.domains.length > 0 || meaning.coreDomains.length > 0) && (
        <div className="tw:text-xs tw:text-muted-foreground">
          <DomainLinks domains={meaning.domains} kind={ownDomainKind} {...domainLinksProps} />
          {meaning.domains.length > 0 && meaning.coreDomains.length > 0 && ' — '}
          <DomainLinks domains={meaning.coreDomains} kind="contextual" {...domainLinksProps} />
        </div>
      )}
      <LemmaRow
        label={libraryString(localizedStrings, 'forms')}
        lemmas={meaning.forms}
        lexicon={lexicon}
        localizedStrings={localizedStrings}
        areSourceLanguageWords={false}
      />
      <LemmaRow
        label={libraryString(localizedStrings, 'valency')}
        lemmas={meaning.valency}
        lexicon={lexicon}
        localizedStrings={localizedStrings}
        areSourceLanguageWords={false}
      />
      <LemmaRow
        label={libraryString(localizedStrings, 'synonyms')}
        lemmas={meaning.synonyms}
        lexicon={lexicon}
        localizedStrings={localizedStrings}
        onEntryLinkClick={onEntryLinkClick}
      />
      <LemmaRow
        label={libraryString(localizedStrings, 'antonyms')}
        lemmas={meaning.antonyms}
        lexicon={lexicon}
        localizedStrings={localizedStrings}
        onEntryLinkClick={onEntryLinkClick}
      />
      <OccurrenceList
        localizedStrings={localizedStrings}
        lexicon={lexicon}
        meaning={meaning}
        onSelectOccurrence={onSelectOccurrence}
      />
    </>
  );
}

/**
 * A lexical meaning's card, with its contextual meanings under it. The meaning a word occurrence
 * uses is outlined. Only the contextual meanings that occur in the verse in focus (or that the word
 * uses) are shown, with a link to show all of them; the same in Simple and Power mode.
 */
export function LibraryMeaningCard({
  meaning,
  localizedStrings,
  lexicon,
  highlight,
  focusVerse,
  focusReference,
  domain,
  onEntryLinkClick,
  onDomainClick,
  onSelectOccurrence,
}: SharedProps & {
  meaning: LibraryMeaning;
  /** The domain whose list the entry was opened from: the meanings in it are outlined */
  domain?: LibraryDomainKey;
  /** `undefined` until the verse has been converted into the dictionary's versification */
  focusVerse: LibraryFocusVerse | undefined;
  /** The verse in focus, as the interface shows it */
  focusReference: string;
}) {
  const isUsedHere = highlight?.lexicalMeaningId === meaning.id;
  const [areAllContextualMeaningsShown, setAreAllContextualMeaningsShown] = useState(false);
  const usedHereBadge = (
    <Badge variant="outline" className="tw:ms-2 tw:border-primary tw:text-primary">
      {libraryString(localizedStrings, 'usedHere')}
    </Badge>
  );

  const isInDomain = (candidate: LibraryMeaning) =>
    domain !== undefined && isMeaningInDomain(candidate, domain);
  const inDomainBadge = domain && (
    <Badge
      variant="outline"
      className={`tw:ms-2 ${DOMAIN_KIND_BORDER_CLASSES[domain.kind]} ${DOMAIN_KIND_CLASSES[domain.kind]}`}
    >
      {libraryString(localizedStrings, 'inDomain', { domain: domain.label })}
    </Badge>
  );
  // A meaning used here is outlined as used here; another in the domain, in the domain's colour
  const outlineClass = (isMarked: boolean, isInTheDomain: boolean, otherwise: string) => {
    if (isMarked) return 'tw:border-2 tw:border-primary';
    if (isInTheDomain && domain) return `tw:border-2 ${DOMAIN_KIND_BORDER_CLASSES[domain.kind]}`;
    return otherwise;
  };

  const { contextualMeanings } = meaning;
  // A meaning in context is used here when the word uses it, or when the word uses this lexical
  // meaning and the verse is listed under the meaning in context too: SDBH lists a verse under
  // each of the contexts it fits
  const isContextualMeaningUsedHere = (contextualMeaning: LibraryMeaning) =>
    isUsedHere &&
    (highlight?.contextualMeaningId === contextualMeaning.id ||
      occursIn(contextualMeaning, focusVerse));
  const contextualMeaningsInFocus = contextualMeanings.filter(
    (contextualMeaning) =>
      occursIn(contextualMeaning, focusVerse) ||
      isContextualMeaningUsedHere(contextualMeaning) ||
      isInDomain(contextualMeaning),
  );

  const renderContextualMeanings = (shown: LibraryMeaning[]) =>
    shown.length > 0 && (
      <div className="tw:flex tw:flex-col tw:gap-2 tw:ps-5 tw:pt-1">
        {shown.map((contextualMeaning) => {
          const isMarked = isContextualMeaningUsedHere(contextualMeaning);
          const isInTheDomain = isInDomain(contextualMeaning);
          return (
            <div
              key={contextualMeaning.id}
              className={`tw:flex tw:flex-col tw:gap-0.5 tw:rounded tw:p-2 ${outlineClass(
                isMarked,
                isInTheDomain,
                'tw:border-s-2 tw:border-border',
              )}`}
              data-meaning-id={contextualMeaning.id}
              data-used-here={isMarked || undefined}
              data-in-domain={isInTheDomain || undefined}
            >
              <div className="tw:text-xs tw:uppercase tw:text-muted-foreground">
                {libraryString(localizedStrings, CONTEXTUAL_KIND_NAMES[contextualMeaning.kind])}
                {isMarked && usedHereBadge}
                {isInTheDomain && inDomainBadge}
              </div>
              <MeaningBody
                meaning={contextualMeaning}
                localizedStrings={localizedStrings}
                lexicon={lexicon}
                onEntryLinkClick={onEntryLinkClick}
                onDomainClick={onDomainClick}
                onSelectOccurrence={onSelectOccurrence}
              />
            </div>
          );
        })}
      </div>
    );

  const renderContextualMeaningsInFocus = () => {
    const hasMoreThanInFocus = contextualMeaningsInFocus.length < contextualMeanings.length;
    return (
      <div>
        {renderContextualMeanings(
          areAllContextualMeaningsShown ? contextualMeanings : contextualMeaningsInFocus,
        )}
        {hasMoreThanInFocus && (
          <Button
            variant="link"
            size="sm"
            className="tw:h-auto tw:px-1 tw:py-0.5"
            onClick={() => setAreAllContextualMeaningsShown(!areAllContextualMeaningsShown)}
          >
            {areAllContextualMeaningsShown
              ? libraryString(localizedStrings, 'showContextualMeaningsInVerse', {
                  reference: focusReference,
                })
              : libraryCountString(
                  localizedStrings,
                  'showAllContextualMeanings',
                  contextualMeanings.length,
                )}
          </Button>
        )}
      </div>
    );
  };

  const hasUsedHereBadge = isUsedHere && highlight?.contextualMeaningId === undefined;
  const isCardInDomain = isInDomain(meaning);
  return (
    <div
      className={`tw:rounded-md tw:border tw:p-3 tw:flex tw:items-baseline tw:gap-2 ${outlineClass(
        isUsedHere,
        isCardInDomain,
        'tw:border-border',
      )}`}
      style={{ marginInlineStart: `${meaning.indent * 1.25}rem` }}
      data-meaning-id={meaning.id}
      data-used-here={isUsedHere || undefined}
      data-in-domain={isCardInDomain || undefined}
    >
      {/* The letter stands beside the meaning's first line, saving a line of its own */}
      {meaning.letter && (
        <span className="tw:min-w-4 tw:shrink-0 tw:font-bold">{meaning.letter}</span>
      )}
      <div className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-1">
        {(meaning.code || meaning.isFallback || hasUsedHereBadge || isCardInDomain) && (
          <div className="tw:flex tw:items-baseline tw:gap-2">
            {meaning.code && (
              <span className="tw:text-xs tw:text-muted-foreground">{meaning.code}</span>
            )}
            {meaning.isFallback && (
              <Badge variant="secondary">{libraryString(localizedStrings, 'inEnglish')}</Badge>
            )}
            {hasUsedHereBadge && usedHereBadge}
            {isCardInDomain && inDomainBadge}
          </div>
        )}
        <MeaningBody
          meaning={meaning}
          localizedStrings={localizedStrings}
          lexicon={lexicon}
          onEntryLinkClick={onEntryLinkClick}
          onDomainClick={onDomainClick}
          onSelectOccurrence={onSelectOccurrence}
        />
        {contextualMeanings.length > 0 && renderContextualMeaningsInFocus()}
      </div>
    </div>
  );
}
