import { Fragment, ReactNode, useEffect, useRef, useState } from 'react';
import type {
  TextualNote,
  TextualNoteGroups,
  TextualNoteGuide,
  TextualNoteGuideBlock,
  TextualNoteSummary,
} from 'platform-lexical-tools';
import { SerializedVerseRef } from '@sillsdev/scripture';
import { Badge, Button, Skeleton } from 'platform-bible-react';
import { LanguageStrings } from 'platform-bible-utils';
import { libraryString, LibraryStringName } from '../../utils/library-ui.utils';
import { ArticleNode, parseArticleMarkup } from '../../utils/article-markup.utils';
import { formatRange, toVerseRef } from '../../utils/verse-range.utils';
import { GROUP_PREVIEW_COUNT } from './encyclopedia-tab.component';
import type { TextualNoteGuideDocument } from './use-textual-notes-tab.hook';

const GROUPS: { group: keyof TextualNoteGroups; heading: LibraryStringName }[] = [
  { group: 'word', heading: 'encyclopedia_thisWord' },
  { group: 'verse', heading: 'encyclopedia_thisVerse' },
  { group: 'chapter', heading: 'encyclopedia_thisChapter' },
  { group: 'book', heading: 'encyclopedia_thisBook' },
];

const LINK_CLASS = 'tw:cursor-pointer tw:text-primary tw:underline-offset-2 tw:hover:underline';

/** Renders the package's markup: text, `<b>`, `<i>`, and Hebrew or Greek runs */
function renderMarkupNodes(nodes: ArticleNode[]): ReactNode[] {
  return nodes.map((node, index) => {
    // The nodes of a text never change order, so their position is a stable key
    const key = index;
    switch (node.kind) {
      case 'text':
        return <Fragment key={key}>{node.text}</Fragment>;
      case 'style': {
        const children = renderMarkupNodes(node.children);
        if (node.style === 'b') return <b key={key}>{children}</b>;
        if (node.style === 'i') return <i key={key}>{children}</i>;
        return <Fragment key={key}>{children}</Fragment>;
      }
      case 'language':
        return (
          <span key={key} lang={node.language} dir={node.language === 'hbo' ? 'rtl' : 'ltr'}>
            {renderMarkupNodes(node.children)}
          </span>
        );
      case 'articleLink':
        return <Fragment key={key}>{renderMarkupNodes(node.children)}</Fragment>;
      default:
        return undefined;
    }
  });
}

/** A text in the Textual notes package's markup, ready to display */
export function NoteMarkup({ text }: { text: string }) {
  return <>{renderMarkupNodes(parseArticleMarkup(text))}</>;
}

/** The text of a markup string without its tags, for a tooltip */
export function plainText(text: string): string {
  const flatten = (nodes: ArticleNode[]): string =>
    nodes
      .map((node) => {
        if (node.kind === 'text') return node.text;
        if ('children' in node) return flatten(node.children);
        return '';
      })
      .join('');
  return flatten(parseArticleMarkup(text));
}

/** The number a factor begins with ("7(?)" is factor 7), if any */
export function factorNumber(factor: string): string | undefined {
  return /^\s*(\d+)/.exec(plainText(factor))?.[1];
}

/** The guide's explanation of a rating or a factor, without its markup */
function explanation(blocks: TextualNoteGuideBlock[] | undefined, key: string | undefined) {
  if (!blocks || !key) return undefined;
  const start = blocks.findIndex((candidate) => candidate.key === key);
  if (start < 0) return undefined;
  // A factor is a heading followed by the paragraphs that explain it; a rating is one item
  const parts = [plainText(blocks[start].text)];
  if (blocks[start].kind.startsWith('heading'))
    for (let index = start + 1; index < blocks.length; index++) {
      const block = blocks[index];
      if (block.kind.startsWith('heading') || block.key) break;
      parts.push(plainText(block.text));
    }
  return parts.join('\n');
}

function noteReference(note: TextualNoteSummary): string {
  return formatRange(
    { book: note.book, chapter: note.chapter, verse: note.verse },
    { book: note.book, chapter: note.lastChapter, verse: note.lastVerse },
  );
}

function RatingBadge({ rating, title }: { rating: string; title: string | undefined }) {
  return (
    <Badge variant="outline" className="tw:shrink-0 tw:font-semibold" title={title}>
      {rating}
    </Badge>
  );
}

function SummaryRow({
  summary,
  guide,
  onSelect,
}: {
  summary: TextualNoteSummary;
  guide: TextualNoteGuide | undefined;
  onSelect: (noteId: string) => void;
}) {
  // The rating letter may carry a comment ("B (Qere)"); its first letter names the rating
  const ratingKey = summary.rating?.trim().charAt(0).toUpperCase();
  return (
    <li>
      <button
        type="button"
        className="tw:flex tw:w-full tw:cursor-pointer tw:flex-col tw:gap-0.5 tw:rounded-md tw:px-1.5 tw:py-1 tw:text-start tw:hover:bg-accent"
        onClick={() => onSelect(summary.noteId)}
      >
        <span className="tw:flex tw:items-center tw:gap-2">
          <span className="tw:text-sm tw:font-medium tw:text-primary">
            {noteReference(summary)}
          </span>
          {summary.rating && (
            <RatingBadge rating={summary.rating} title={explanation(guide?.ratings, ratingKey)} />
          )}
          {summary.preferredSource && (
            <span lang="hbo" dir="rtl" className="tw:truncate tw:text-lg">
              <NoteMarkup text={summary.preferredSource} />
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

export type NotePassageProps = {
  localizedStrings: LanguageStrings;
  /** `undefined` while they are being read */
  groups: TextualNoteGroups | undefined;
  guide: TextualNoteGuide | undefined;
  /** The verse, as the user numbers it, for the message when there is no note */
  reference: string;
  /** False in the New Testament and the deuterocanon, which the notes do not cover */
  isOldTestament: boolean;
  onSelectNote: (noteId: string) => void;
};

/**
 * The Textual notes on the clicked word and the passage, grouped as This word, This verse, This
 * chapter and This book, each note in text order on one line: its reference and the rating and
 * Hebrew of the reading the committee prefers (the suggestion is left for Details). Each group
 * shows its first few, with a link to show the rest; an empty group is left out.
 */
export function NotePassage({
  localizedStrings,
  groups,
  guide,
  reference,
  isOldTestament,
  onSelectNote,
}: NotePassageProps) {
  const [expanded, setExpanded] = useState<Set<keyof TextualNoteGroups>>(new Set());
  if (!isOldTestament)
    return (
      <p className="tw:p-3 tw:text-muted-foreground">
        {libraryString(localizedStrings, 'textualNotes_oldTestamentOnly')}
      </p>
    );
  if (!groups) return <Skeleton className="tw:m-3 tw:h-24" />;
  const shownGroups = GROUPS.filter(({ group }) => groups[group].length > 0);
  if (shownGroups.length === 0)
    return (
      <p className="tw:p-3 tw:text-muted-foreground">
        {libraryString(localizedStrings, 'textualNotes_nothingLinked', { reference })}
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
            <ul className="tw:flex tw:flex-col">
              {shown.map((summary) => (
                <SummaryRow
                  key={summary.noteId}
                  summary={summary}
                  guide={guide}
                  onSelect={onSelectNote}
                />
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

export type NoteDetailsViewProps = {
  localizedStrings: LanguageStrings;
  note: TextualNote;
  guide: TextualNoteGuide | undefined;
  /** Goes to a verse, numbered as the Source text numbers it */
  onSelectVerse: (verseRef: SerializedVerseRef) => void;
  /** Opens the explanation of the ratings or the factors, at one of them */
  onOpenGuide: (document: TextualNoteGuideDocument, key?: string) => void;
};

/**
 * A Textual note in full, as the Alignment tool shows it: its reference (a link that moves the
 * Library's scroll group), each reading with its Hebrew, rating, literal translation, the modern
 * versions' renderings and the factors, then the remark and the suggestion. Pointing at a rating or
 * a factor shows the report's explanation of it; clicking one opens that explanation in the tab.
 */
export function NoteDetailsView({
  localizedStrings,
  note,
  guide,
  onSelectVerse,
  onOpenGuide,
}: NoteDetailsViewProps) {
  const text = (name: LibraryStringName) => libraryString(localizedStrings, name);
  return (
    <article lang={note.language} className="tw:flex tw:flex-col tw:gap-3 tw:p-3">
      <h2 className="tw:text-lg tw:font-semibold tw:leading-tight">
        <button
          type="button"
          className={LINK_CLASS}
          onClick={() =>
            onSelectVerse(toVerseRef({ book: note.book, chapter: note.chapter, verse: note.verse }))
          }
        >
          {noteReference(note)}
        </button>
      </h2>
      <ol className="tw:flex tw:flex-col tw:gap-3">
        {note.readings.map((reading, index) => {
          const ratingKey = reading.rating?.trim().charAt(0).toUpperCase();
          return (
            // A note's readings never change order, so their position is a stable key
            // eslint-disable-next-line react/no-array-index-key
            <li key={index} className="tw:flex tw:flex-col tw:gap-1">
              <div className="tw:flex tw:items-center tw:gap-2">
                {reading.rating && (
                  <button
                    type="button"
                    className="tw:cursor-pointer"
                    aria-label={`${text('textualNotes_rating')} ${reading.rating}`}
                    onClick={() => onOpenGuide('ratings', ratingKey)}
                  >
                    <RatingBadge
                      rating={reading.rating}
                      title={explanation(guide?.ratings, ratingKey)}
                    />
                  </button>
                )}
                <span
                  lang="hbo"
                  dir="rtl"
                  className={`tw:text-2xl tw:leading-snug ${index > 0 ? 'tw:text-muted-foreground' : ''}`}
                >
                  <NoteMarkup text={reading.source} />
                </span>
              </div>
              {reading.literal && (
                <p className="tw:ms-4 tw:italic">
                  <NoteMarkup text={reading.literal} />
                </p>
              )}
              {reading.versions.length > 0 && (
                // Every reading's table has the same columns (fixed layout, a version column wide
                // enough for the versions' short names), so the tables of one note line up
                <table className="tw:ms-8 tw:w-[calc(100%-2rem)] tw:table-fixed tw:border-collapse tw:text-sm">
                  <colgroup>
                    <col className="tw:w-14" />
                    <col />
                  </colgroup>
                  <tbody>
                    {reading.versions.map(({ version, rendering }) => (
                      <tr key={version} className="tw:border-b tw:border-border tw:last:border-b-0">
                        <th
                          scope="row"
                          className="tw:truncate tw:py-0.5 tw:pe-3 tw:text-start tw:align-top tw:font-semibold"
                        >
                          {version}
                        </th>
                        <td className="tw:py-0.5 tw:align-top tw:text-muted-foreground">
                          <NoteMarkup text={rendering} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {reading.factors.length > 0 && (
                <p className="tw:ms-4 tw:text-sm">
                  <span className="tw:font-semibold">{text('textualNotes_factors')}:</span>{' '}
                  {reading.factors.map((factor, factorIndex) => {
                    const key = factorNumber(factor);
                    return (
                      // A reading's factors never change order, so their position is a stable key
                      // eslint-disable-next-line react/no-array-index-key
                      <Fragment key={factorIndex}>
                        {factorIndex > 0 && ', '}
                        {key ? (
                          <button
                            type="button"
                            className={LINK_CLASS}
                            title={explanation(guide?.factors, key)}
                            onClick={() => onOpenGuide('factors', key)}
                          >
                            <NoteMarkup text={factor} />
                          </button>
                        ) : (
                          <NoteMarkup text={factor} />
                        )}
                      </Fragment>
                    );
                  })}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {note.remark && (
        <p>
          <span className="tw:font-semibold">{text('textualNotes_remark')}:</span>{' '}
          <NoteMarkup text={note.remark} />
        </p>
      )}
      {note.suggestion && (
        <p>
          <span className="tw:font-semibold">{text('textualNotes_suggestion')}:</span>{' '}
          <NoteMarkup text={note.suggestion} />
        </p>
      )}
      <p className="tw:flex tw:flex-wrap tw:gap-x-3 tw:text-sm">
        <button type="button" className={LINK_CLASS} onClick={() => onOpenGuide('ratings')}>
          {text('textualNotes_aboutRatings')}
        </button>
        <button type="button" className={LINK_CLASS} onClick={() => onOpenGuide('factors')}>
          {text('textualNotes_aboutFactors')}
        </button>
      </p>
      <p className="tw:text-xs tw:text-muted-foreground">{text('textualNotes_attribution')}</p>
    </article>
  );
}

export type NoteGuideViewProps = {
  guide: TextualNoteGuide;
  document: TextualNoteGuideDocument;
  /** The rating or factor to scroll to and outline */
  focusKey?: string;
};

/** The report's explanation of its ratings or its factors, scrolled to the one asked about */
export function NoteGuideView({ guide, document, focusKey }: NoteGuideViewProps) {
  // React sets an element ref to null, not undefined
  // eslint-disable-next-line no-null/no-null
  const focusRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    focusRef.current?.scrollIntoView({ block: 'start' });
  }, [document, focusKey]);
  const blocks = document === 'ratings' ? guide.ratings : guide.factors;
  return (
    <article lang={guide.language} className="tw:flex tw:flex-col tw:gap-2 tw:p-3">
      {blocks.map((block, index) => {
        const isFocus = focusKey !== undefined && block.key === focusKey;
        const content = <NoteMarkup text={block.text} />;
        const className = isFocus ? 'tw:rounded-sm tw:bg-accent tw:px-1' : undefined;
        let element: ReactNode;
        if (block.kind === 'heading1')
          element = <h2 className="tw:text-lg tw:font-semibold">{content}</h2>;
        else if (block.kind === 'heading2')
          element = <h3 className="tw:mt-2 tw:font-semibold">{content}</h3>;
        else if (block.kind === 'heading3')
          element = <h4 className="tw:mt-1 tw:font-medium">{content}</h4>;
        else if (block.kind === 'item') element = <p className="tw:ms-4">{content}</p>;
        else element = <p>{content}</p>;
        return (
          // The guide's blocks never change order, so their position is a stable key
          // eslint-disable-next-line react/no-array-index-key
          <div key={index} ref={isFocus ? focusRef : undefined} className={className}>
            {element}
          </div>
        );
      })}
    </article>
  );
}
