import { Fragment, ReactNode, useState } from 'react';
import type {
  EncyclopediaArticle,
  EncyclopediaArticleKey,
  EncyclopediaFocusRequest,
  EncyclopediaImage,
  EncyclopediaLemma,
  LibraryOccurrence,
} from 'platform-lexical-tools';
import { Canon, SerializedVerseRef } from '@sillsdev/scripture';
import { Button } from 'platform-bible-react';
import { formatScrRef, LanguageStrings } from 'platform-bible-utils';
import {
  ArticleNode,
  parseArticleMarkup,
  wordIdToOccurrence,
  wordIdsToOccurrences,
} from '../../utils/article-markup.utils';
import { groupOccurrences } from '../../utils/occurrence-groups.utils';
import { libraryString } from '../../utils/library-ui.utils';
import { formatRange, toVerseRef } from '../../utils/verse-range.utils';

/** How many verses of a word's list show before "Show more" */
const REFERENCE_PAGE = 30;

const LINK_CLASS = 'tw:cursor-pointer tw:text-primary tw:underline-offset-2 tw:hover:underline';

export type EncyclopediaArticleViewProps = {
  article: EncyclopediaArticle;
  localizedStrings: LanguageStrings;
  /**
   * Goes to a verse, numbered as the Source text numbers it, and names the link picked, so windows
   * that show the Source text can point out its words
   */
  onSelectVerse: (verseRef: SerializedVerseRef, focus: EncyclopediaFocusRequest) => void;
  /** Opens another article in the same window */
  onSelectArticle: (key: EncyclopediaArticleKey) => void;
};

/** A verse link inside an article: the article itself is added by the article view */
type ArticleVerseLink = Omit<EncyclopediaFocusRequest, keyof EncyclopediaArticleKey>;

/** The links inside an article */
type ArticleLinkProps = {
  onSelectVerse: (verseRef: SerializedVerseRef, link: ArticleVerseLink) => void;
  onSelectArticle: EncyclopediaArticleViewProps['onSelectArticle'];
};

/** The script a Handbook's word list is in: Hebrew for Hebrew and Aramaic, otherwise Greek */
function lemmaLanguage(language: string): 'hbo' | 'grc' {
  return language.toLowerCase() === 'greek' ? 'grc' : 'hbo';
}

/**
 * An article's image, or, when its picture cannot be loaded, a box of the same proportions saying
 * so. The pictures come from the Image set package, which may not be installed or may lack one.
 */
function ArticleImage({
  image,
  unavailableText,
}: {
  image: EncyclopediaImage;
  unavailableText: string;
}) {
  const [hasFailed, setHasFailed] = useState(false);
  return (
    <figure className="tw:my-2 tw:flex tw:flex-col tw:items-center tw:gap-1">
      {hasFailed ? (
        <div
          role="img"
          aria-label={image.caption || image.description}
          style={{ aspectRatio: `${image.width || 4} / ${image.height || 3}` }}
          className="tw:flex tw:max-h-48 tw:w-48 tw:max-w-full tw:items-center tw:justify-center tw:rounded-sm tw:bg-muted tw:p-2 tw:text-center tw:text-xs tw:text-muted-foreground"
        >
          {unavailableText}
        </div>
      ) : (
        <img
          src={image.url}
          alt={image.caption || image.description}
          width={image.width}
          height={image.height}
          loading="lazy"
          onError={() => setHasFailed(true)}
          className="tw:h-auto tw:max-h-96 tw:max-w-full tw:rounded-sm tw:object-contain"
        />
      )}
      {(image.caption || image.copyright) && (
        <figcaption className="tw:text-center tw:text-xs tw:text-muted-foreground">
          {image.caption}
          {image.caption && image.copyright && ' · '}
          {image.copyright}
        </figcaption>
      )}
    </figure>
  );
}

/**
 * Renders a paragraph's nodes. Images are drawn by the paragraph itself, above its text, since a
 * figure cannot sit inside a paragraph.
 */
function renderNodes(nodes: ArticleNode[], props: ArticleLinkProps): ReactNode[] {
  return nodes.map((node, index) => {
    // The nodes of a paragraph never change order, so their position is a stable key
    const key = index;
    switch (node.kind) {
      case 'text':
        return <Fragment key={key}>{node.text}</Fragment>;
      case 'style': {
        const children = renderNodes(node.children, props);
        if (node.style === 'i') return <i key={key}>{children}</i>;
        if (node.style === 'b') return <b key={key}>{children}</b>;
        if (node.style === 'u') return <u key={key}>{children}</u>;
        if (node.style === 'sup') return <sup key={key}>{children}</sup>;
        return <abbr key={key}>{children}</abbr>;
      }
      case 'scripture':
        return (
          <button
            key={key}
            type="button"
            className={LINK_CLASS}
            onClick={() =>
              props.onSelectVerse(toVerseRef(node.first), { first: node.first, last: node.last })
            }
          >
            {formatRange(node.first, node.last)}
          </button>
        );
      case 'articleLink':
        return (
          <button
            key={key}
            type="button"
            className={LINK_CLASS}
            onClick={() =>
              props.onSelectArticle({ handbook: node.handbook, articleKey: node.articleKey })
            }
          >
            {renderNodes(node.children, props)}
          </button>
        );
      case 'language':
        return (
          <span key={key} lang={node.language} dir={node.language === 'hbo' ? 'rtl' : 'ltr'}>
            {renderNodes(node.children, props)}
          </span>
        );
      default:
        return undefined;
    }
  });
}

function ArticleParagraph({
  paragraph,
  images,
  imageUnavailableText,
  ...props
}: ArticleLinkProps & {
  paragraph: string;
  images: EncyclopediaArticle['images'];
  imageUnavailableText: string;
}) {
  const nodes = parseArticleMarkup(paragraph);
  const shownImages = nodes.flatMap((node) =>
    node.kind === 'image' && images[node.imageId] ? [images[node.imageId]] : [],
  );
  const textNodes = nodes.filter((node) => node.kind !== 'image');
  const hasText = textNodes.some((node) => node.kind !== 'text' || node.text.trim() !== '');
  return (
    <>
      {shownImages.map((image) => (
        <ArticleImage key={image.imageId} image={image} unavailableText={imageUnavailableText} />
      ))}
      {hasText && <p className="tw:my-1.5">{renderNodes(textNodes, props)}</p>}
    </>
  );
}

/** The verses a Handbook lists for one of its words, compactly, each opening its verse */
function LemmaReferences({
  lemma,
  localizedStrings,
  onSelectVerse,
}: Pick<EncyclopediaArticleViewProps, 'localizedStrings'> &
  Pick<ArticleLinkProps, 'onSelectVerse'> & {
    lemma: EncyclopediaLemma;
  }) {
  const [shown, setShown] = useState(REFERENCE_PAGE);
  const occurrences = wordIdsToOccurrences(lemma.references);
  const remaining = occurrences.length - shown;
  const link = (occurrence: LibraryOccurrence, label: string) => (
    <button
      type="button"
      className={LINK_CLASS}
      aria-label={formatScrRef(toVerseRef(occurrence), 'English')}
      onClick={() =>
        // The Handbook names this word's own occurrences, so those are the words to point out
        onSelectVerse(toVerseRef(occurrence), {
          first: occurrence,
          marbleWordIds: lemma.references.filter((wordId) => {
            const other = wordIdToOccurrence(wordId);
            return (
              other?.book === occurrence.book &&
              other.chapter === occurrence.chapter &&
              other.verse === occurrence.verse
            );
          }),
        })
      }
    >
      {label}
    </button>
  );
  return (
    <span className="tw:text-sm">
      {groupOccurrences(occurrences.slice(0, shown)).map((book, bookIndex) => (
        <Fragment
          key={`${book.book} ${book.chapters[0].chapter}:${book.chapters[0].runs[0].first.verse}`}
        >
          {bookIndex > 0 && '; '}
          {book.chapters.map((chapter, chapterIndex) => (
            <Fragment key={`${chapter.chapter}:${chapter.runs[0].first.verse}`}>
              {chapterIndex > 0 && '; '}
              {chapter.runs.map((run, runIndex) => {
                let label = `${run.first.verse}`;
                if (runIndex === 0) label = `${chapter.chapter}:${label}`;
                if (runIndex === 0 && chapterIndex === 0)
                  label = `${Canon.bookIdToEnglishName(book.book)} ${label}`;
                return (
                  <Fragment key={run.first.verse}>
                    {runIndex > 0 && ', '}
                    {link(run.first, label)}
                    {run.last && <>–{link(run.last, `${run.last.verse}`)}</>}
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
          onClick={() => setShown(shown + REFERENCE_PAGE)}
        >
          {libraryString(localizedStrings, 'showMore', {
            count: Math.min(remaining, REFERENCE_PAGE),
          })}
        </Button>
      )}
    </span>
  );
}

/**
 * A Handbook article in full, as the Encyclopedia's Details view shows it: where it sits in its
 * Handbook, its sections with their words, verses and images, the topics below it, and the
 * Handbook's attribution at the foot. Verses and links to other articles are clickable.
 */
export function EncyclopediaArticleView({
  article,
  localizedStrings,
  onSelectVerse,
  onSelectArticle,
}: EncyclopediaArticleViewProps) {
  const selectVerse: ArticleLinkProps['onSelectVerse'] = (verseRef, link) =>
    onSelectVerse(verseRef, {
      handbook: article.handbook,
      articleKey: article.articleKey,
      ...link,
    });
  const linkProps: ArticleLinkProps = { onSelectVerse: selectVerse, onSelectArticle };
  return (
    <article className="tw:flex tw:flex-col tw:gap-2 tw:p-3">
      <nav className="tw:flex tw:flex-wrap tw:items-center tw:gap-1 tw:text-xs tw:text-muted-foreground">
        <span>{article.handbookTitle}</span>
        {article.path.map((item) => (
          <Fragment key={item.articleKey}>
            <span aria-hidden>›</span>
            <button
              type="button"
              className={LINK_CLASS}
              onClick={() =>
                onSelectArticle({ handbook: article.handbook, articleKey: item.articleKey })
              }
            >
              {item.title}
            </button>
          </Fragment>
        ))}
      </nav>
      <h1 className="tw:text-lg tw:font-semibold">{article.title}</h1>
      {article.sections.map((section, sectionIndex) => (
        // Sections keep the Handbook's order and never move, so their position is a stable key
        // eslint-disable-next-line react/no-array-index-key
        <section key={sectionIndex} className="tw:flex tw:flex-col">
          {section.heading && (
            <h2 className="tw:mt-1 tw:text-sm tw:font-semibold">{section.heading}</h2>
          )}
          {section.subheading && <h3 className="tw:text-sm tw:italic">{section.subheading}</h3>}
          {section.lemmas.map((lemma) => (
            <div key={`${lemma.lemma} ${lemma.transliteration}`} className="tw:my-1">
              <span
                lang={lemmaLanguage(lemma.language)}
                dir={lemmaLanguage(lemma.language) === 'hbo' ? 'rtl' : 'ltr'}
                className="tw:text-base"
              >
                {lemma.lemma}
              </span>
              {lemma.transliteration && (
                <i className="tw:ms-2 tw:text-muted-foreground">{lemma.transliteration}</i>
              )}
              {lemma.references.length > 0 && (
                <div className="tw:ps-4">
                  <LemmaReferences
                    lemma={lemma}
                    localizedStrings={localizedStrings}
                    onSelectVerse={selectVerse}
                  />
                </div>
              )}
            </div>
          ))}
          {section.paragraphs.map((paragraph, paragraphIndex) => (
            <ArticleParagraph
              // Paragraphs keep the Handbook's order and never move
              // eslint-disable-next-line react/no-array-index-key
              key={paragraphIndex}
              paragraph={paragraph}
              images={article.images}
              imageUnavailableText={libraryString(
                localizedStrings,
                'encyclopedia_imageUnavailable',
              )}
              {...linkProps}
            />
          ))}
        </section>
      ))}
      {article.children.length > 0 && (
        <section>
          <h2 className="tw:mt-1 tw:text-sm tw:font-semibold">
            {libraryString(localizedStrings, 'encyclopedia_topics')}
          </h2>
          <ul className="tw:list-disc tw:ps-5">
            {article.children.map((child) => (
              <li key={child.articleKey}>
                <button
                  type="button"
                  className={LINK_CLASS}
                  onClick={() =>
                    onSelectArticle({ handbook: article.handbook, articleKey: child.articleKey })
                  }
                >
                  {child.title}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <footer className="tw:mt-2 tw:border-t tw:pt-2 tw:text-xs tw:text-muted-foreground">
        {article.attribution}
      </footer>
    </article>
  );
}
