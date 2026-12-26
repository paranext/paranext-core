import { Fragment, useState } from 'react';
import type {
  ImageDetails,
  ImageGroups,
  ImageSetKind,
  ImageSummary,
  LibraryOccurrence,
} from 'platform-lexical-tools';
import { Canon, SerializedVerseRef } from '@sillsdev/scripture';
import { Button, Skeleton } from 'platform-bible-react';
import { formatScrRef, LanguageStrings } from 'platform-bible-utils';
import { libraryString, LibraryStringName } from '../../utils/library-ui.utils';
import { wordIdToOccurrence } from '../../utils/article-markup.utils';
import { toVerseRef } from '../../utils/verse-range.utils';
import { groupVerseRanges } from '../../utils/occurrence-groups.utils';
import { GROUP_PREVIEW_COUNT } from './encyclopedia-tab.component';

const GROUPS: { group: keyof ImageGroups; heading: LibraryStringName }[] = [
  { group: 'word', heading: 'encyclopedia_thisWord' },
  { group: 'verse', heading: 'encyclopedia_thisVerse' },
  { group: 'chapter', heading: 'encyclopedia_thisChapter' },
  { group: 'book', heading: 'encyclopedia_thisBook' },
];

const LINK_CLASS = 'tw:cursor-pointer tw:text-primary tw:underline-offset-2 tw:hover:underline';

/** A reference that opens its verse, showing `label` and named by the full reference */
function VerseLink({
  occurrence,
  label,
  onSelect,
}: {
  occurrence: LibraryOccurrence;
  label: string;
  onSelect: (verseRef: SerializedVerseRef) => void;
}) {
  // A whole book (chapter 0) or chapter (verse 0) opens at its start
  const verseRef = toVerseRef({
    ...occurrence,
    chapter: Math.max(occurrence.chapter, 1),
    verse: Math.max(occurrence.verse, 1),
  });
  return (
    <button
      type="button"
      className={LINK_CLASS}
      aria-label={formatScrRef(verseRef, 'English')}
      onClick={() => onSelect(verseRef)}
    >
      {label}
    </button>
  );
}

/**
 * The verses an image is linked to, as compact as the dictionary's occurrences ("Genesis 1:1–5, 9;
 * 2:4; Exodus 3:1"): each book and chapter named once, overlapping and following ranges joined.
 * Each end of a range opens its verse. A whole book is named alone ("Romans") and a whole chapter
 * without a verse ("Numbers 8").
 */
function ReferenceList({
  references,
  onSelectVerse,
}: {
  references: ImageDetails['references'];
  onSelectVerse: (verseRef: SerializedVerseRef) => void;
}) {
  const ranges = references.flatMap(({ first, last }) => {
    const firstVerse = wordIdToOccurrence(first);
    const lastVerse = wordIdToOccurrence(last);
    return firstVerse && lastVerse ? [{ first: firstVerse, last: lastVerse }] : [];
  });
  return groupVerseRanges(ranges).map((book, bookIndex) => (
    // Keyed by its first verse: a book or chapter can come back after another
    <Fragment
      key={`${book.book} ${book.chapters[0].chapter}:${book.chapters[0].runs[0].first.verse}`}
    >
      {bookIndex > 0 && '; '}
      {book.chapters.map((chapter, chapterIndex) => (
        <Fragment key={`${chapter.chapter}:${chapter.runs[0].first.verse}`}>
          {chapterIndex > 0 && '; '}
          {chapter.runs.map((run, runIndex) => {
            let firstLabel = `${run.first.verse}`;
            if (runIndex === 0)
              firstLabel = run.first.verse
                ? `${chapter.chapter}:${firstLabel}`
                : `${chapter.chapter}`;
            if (runIndex === 0 && chapterIndex === 0) {
              const bookName = Canon.bookIdToEnglishName(book.book);
              firstLabel = chapter.chapter ? `${bookName} ${firstLabel}` : bookName;
            }
            const { last } = run;
            let lastLabel = '';
            if (last && last.book !== book.book)
              lastLabel = formatScrRef(toVerseRef(last), 'English');
            else if (last && last.chapter !== chapter.chapter)
              lastLabel = `${last.chapter}:${last.verse}`;
            else if (last) lastLabel = `${last.verse}`;
            return (
              <Fragment key={run.first.verse}>
                {runIndex > 0 && ', '}
                <VerseLink occurrence={run.first} label={firstLabel} onSelect={onSelectVerse} />
                {last && (
                  <>
                    –
                    <VerseLink occurrence={last} label={lastLabel} onSelect={onSelectVerse} />
                  </>
                )}
              </Fragment>
            );
          })}
        </Fragment>
      ))}
    </Fragment>
  ));
}

function Thumbnail({
  summary,
  onSelect,
}: {
  summary: ImageSummary;
  onSelect: (marbleImageId: string) => void;
}) {
  const [hasFailed, setHasFailed] = useState(false);
  return (
    <li className="tw:min-w-0">
      <button
        type="button"
        className="tw:flex tw:w-full tw:cursor-pointer tw:flex-col tw:gap-1 tw:rounded-md tw:p-1.5 tw:text-start tw:hover:bg-accent"
        onClick={() => onSelect(summary.marbleImageId)}
      >
        {hasFailed ? (
          <span className="tw:aspect-[4/3] tw:w-full tw:rounded-sm tw:bg-muted" />
        ) : (
          <img
            src={summary.thumbnailUrl}
            alt=""
            loading="lazy"
            onError={() => setHasFailed(true)}
            className="tw:aspect-[4/3] tw:w-full tw:rounded-sm tw:object-cover"
          />
        )}
        <span className="tw:line-clamp-2 tw:text-sm tw:leading-tight tw:text-primary">
          {summary.title}
        </span>
      </button>
    </li>
  );
}

export type ImagePassageProps = {
  localizedStrings: LanguageStrings;
  kind: ImageSetKind;
  /** `undefined` while they are being read */
  groups: ImageGroups | undefined;
  /** The verse, as the user numbers it, for the message when nothing is linked */
  reference: string;
  onSelectImage: (marbleImageId: string) => void;
};

/**
 * The images or maps linked to the word and the passage, grouped as This word, This verse, This
 * chapter and This book, each group a grid of thumbnails with their titles. Each group shows its
 * first few, with a link to show the rest; an empty group is left out.
 */
export function ImagePassage({
  localizedStrings,
  kind,
  groups,
  reference,
  onSelectImage,
}: ImagePassageProps) {
  const [expanded, setExpanded] = useState<Set<keyof ImageGroups>>(new Set());
  if (!groups) return <Skeleton className="tw:m-3 tw:h-24" />;
  const shownGroups = GROUPS.filter(({ group }) => groups[group].length > 0);
  if (shownGroups.length === 0)
    return (
      <p className="tw:p-3 tw:text-muted-foreground">
        {libraryString(
          localizedStrings,
          kind === 'maps' ? 'maps_nothingLinked' : 'images_nothingLinked',
          { reference },
        )}
      </p>
    );
  return (
    <div className="tw:flex tw:flex-col tw:gap-3 tw:p-2">
      {shownGroups.map(({ group, heading }) => {
        const summaries = groups[group];
        const isExpanded = expanded.has(group);
        const shown = isExpanded ? summaries : summaries.slice(0, GROUP_PREVIEW_COUNT);
        return (
          <section key={group} aria-label={libraryString(localizedStrings, heading)}>
            <h2 className="tw:px-1.5 tw:text-sm tw:font-semibold">
              {libraryString(localizedStrings, heading)}
              <span className="tw:ms-1 tw:text-xs tw:font-normal tw:text-muted-foreground">
                {summaries.length}
              </span>
            </h2>
            <ul className="tw:grid tw:grid-cols-[repeat(auto-fill,minmax(8rem,10rem))] tw:gap-1">
              {shown.map((summary) => (
                <Thumbnail key={summary.marbleImageId} summary={summary} onSelect={onSelectImage} />
              ))}
            </ul>
            {!isExpanded && summaries.length > GROUP_PREVIEW_COUNT && (
              <Button
                variant="ghost"
                size="sm"
                className="tw:h-auto tw:px-1.5 tw:py-0.5"
                onClick={() => setExpanded(new Set(expanded).add(group))}
              >
                {libraryString(localizedStrings, 'encyclopedia_showAll', {
                  count: summaries.length,
                })}
              </Button>
            )}
          </section>
        );
      })}
    </div>
  );
}

export type ImageDetailsViewProps = {
  localizedStrings: LanguageStrings;
  image: ImageDetails;
  /** Goes to a verse, numbered as the Source text numbers it */
  onSelectVerse: (verseRef: SerializedVerseRef) => void;
};

/**
 * An image or map in full: the picture, at most the tab's width, its copyright, title, description,
 * subject, keywords and the verses it is linked to, each a link that moves the Library's scroll
 * group. A picture that cannot be loaded shows as a box of the same proportions saying so.
 */
export function ImageDetailsView({
  localizedStrings,
  image,
  onSelectVerse,
}: ImageDetailsViewProps) {
  const [hasFailed, setHasFailed] = useState(false);
  const hasReferences = image.references.some(
    ({ first, last }) => wordIdToOccurrence(first) && wordIdToOccurrence(last),
  );
  return (
    <article lang={image.language} className="tw:flex tw:flex-col tw:gap-2 tw:p-3">
      <figure className="tw:flex tw:flex-col tw:items-center tw:gap-1">
        {hasFailed ? (
          <div
            role="img"
            aria-label={image.title}
            style={{ aspectRatio: `${image.width || 4} / ${image.height || 3}` }}
            className="tw:flex tw:w-64 tw:max-w-full tw:items-center tw:justify-center tw:rounded-sm tw:bg-muted tw:p-2 tw:text-center tw:text-xs tw:text-muted-foreground"
          >
            {libraryString(localizedStrings, 'encyclopedia_imageUnavailable')}
          </div>
        ) : (
          <img
            src={image.url}
            alt={image.title}
            width={image.width}
            height={image.height}
            onError={() => setHasFailed(true)}
            className="tw:h-auto tw:max-w-full tw:rounded-sm tw:object-contain"
          />
        )}
        {image.copyright && (
          <figcaption className="tw:text-center tw:text-xs tw:text-muted-foreground">
            {image.copyright}
          </figcaption>
        )}
      </figure>
      <h2 className="tw:text-lg tw:font-semibold tw:leading-tight">{image.title}</h2>
      {image.description && image.description !== image.title && <p>{image.description}</p>}
      <dl className="tw:grid tw:grid-cols-[auto_1fr] tw:gap-x-3 tw:gap-y-1 tw:text-sm">
        {image.subject && (
          <>
            <dt className="tw:text-muted-foreground">
              {libraryString(localizedStrings, 'images_subject')}
            </dt>
            <dd>{image.subject}</dd>
          </>
        )}
        {image.tags && (
          <>
            <dt className="tw:text-muted-foreground">
              {libraryString(localizedStrings, 'images_keywords')}
            </dt>
            <dd>{image.tags}</dd>
          </>
        )}
        {hasReferences && (
          <>
            <dt className="tw:text-muted-foreground">
              {libraryString(localizedStrings, 'images_references')}
            </dt>
            <dd>
              <ReferenceList references={image.references} onSelectVerse={onSelectVerse} />
            </dd>
          </>
        )}
      </dl>
    </article>
  );
}
