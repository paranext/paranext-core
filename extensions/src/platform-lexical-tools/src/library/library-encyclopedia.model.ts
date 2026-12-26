import papi, { logger } from '@papi/backend';
import type {
  EncyclopediaArticle,
  EncyclopediaArticleKey,
  EncyclopediaArticleSummary,
  EncyclopediaContentsItem,
  EncyclopediaFocusRequest,
  EncyclopediaGroups,
  EncyclopediaGroupsSelector,
  EncyclopediaHandbook,
  EncyclopediaImage,
  EncyclopediaInfo,
  EncyclopediaSection,
} from 'platform-lexical-tools';
import { Canon } from '@sillsdev/scripture';
import { getErrorMessage } from 'platform-bible-utils';

/** The Encyclopedia package format this model reads */
const SUPPORTED_FORMAT = 'slt-encyclopedia';
const SUPPORTED_FORMAT_VERSION = 1;

const NO_PACKAGE: EncyclopediaInfo = { isAvailable: false, handbooks: [] };
const NO_GROUPS: EncyclopediaGroups = { word: [], verse: [], chapter: [], book: [] };

/** How many lemmas a summary shows */
const SUMMARY_LEMMA_COUNT = 3;

type Row = Record<string, unknown>;

type ArticleRow = {
  handbook: string;
  articleKey: string;
  parentKey: string;
  depth: number;
  title: string;
  thumbnailImageId?: string;
};

type ImageRow = Omit<EncyclopediaImage, 'url'> & { file: string };

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asNumber(value: unknown): number {
  return typeof value === 'number' ? value : Number(value ?? 0);
}

/** Reads a JSON array of strings, the way the package stores lists; anything else is empty */
function asStringList(value: unknown): string[] {
  if (typeof value !== 'string' || value === '') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function articleId(handbook: string, articleKey: string): string {
  return `${handbook}:${articleKey}`;
}

/** The image ids a paragraph shows, in the package's `<img id="…"/>` markup */
function imageIdsIn(paragraph: string): string[] {
  return [...paragraph.matchAll(/<img id="([^"]*)"\/>/g)].map(([, imageId]) => imageId);
}

/**
 * Reads the Library's Encyclopedia package: the UBS Handbooks (Fauna, Flora, Realia) in one
 * language, as the Alignment tool's exporter writes them (format in
 * paratext-source-language-tools/docs/resource-packages.md). The package is read-only. Its articles
 * and images are few (under a thousand each), so they are read once when it opens; only the links
 * to words and the articles' text are queried as needed. The pictures are in the Image set package,
 * which the images' URLs point into. Without a package every read is empty, so the Library can say
 * so.
 */
export class LibraryEncyclopedia {
  #nonce: string | undefined;

  #info: EncyclopediaInfo = NO_PACKAGE;

  /** `papi-extension:` URL of the Image set package's images folder, where the pictures are */
  #imagesUrl = '';

  #articles = new Map<string, ArticleRow>();

  /** Each handbook's articles in contents order */
  #contents = new Map<string, ArticleRow[]>();

  #lemmas = new Map<string, string[]>();

  #images = new Map<string, ImageRow>();

  /**
   * Opens the package, or remembers that there is none.
   *
   * @param packageUri - `papi-extension:` URI of the package file
   * @param imagesUrl - `papi-extension:` URL of the Image set package's `images/` folder: the
   *   package names its pictures, which come with the MARBLE image set
   */
  async open(packageUri: string, imagesUrl: string): Promise<void> {
    this.#imagesUrl = imagesUrl;
    let nonce: string;
    try {
      nonce = await papi.database.openDatabase(packageUri, { readOnly: true });
    } catch (e) {
      logger.info(`Library: no Encyclopedia package at ${packageUri} (${getErrorMessage(e)})`);
      return;
    }
    try {
      const rows = await papi.database.select(nonce, 'SELECT key, value FROM package_info');
      const values = new Map(rows.map((row) => [asString(row.key), asString(row.value)]));
      if (values.get('format') !== SUPPORTED_FORMAT)
        throw new Error(`not an Encyclopedia package (format ${values.get('format')})`);
      if (Number(values.get('format_version')) !== SUPPORTED_FORMAT_VERSION)
        throw new Error(`format version ${values.get('format_version')} is not supported`);
      this.#nonce = nonce;
      await this.#readCatalog();
      this.#info = {
        isAvailable: true,
        language: values.get('language'),
        handbooks: await this.#readHandbooks(),
      };
    } catch (e) {
      logger.warn(`Library: cannot read ${packageUri}: ${getErrorMessage(e)}`);
      this.#nonce = undefined;
      await papi.database.closeDatabase(nonce);
    }
  }

  async dispose(): Promise<boolean> {
    if (this.#nonce) await papi.database.closeDatabase(this.#nonce);
    this.#nonce = undefined;
    this.#info = NO_PACKAGE;
    return true;
  }

  async getInfo(): Promise<EncyclopediaInfo> {
    return this.#info;
  }

  async getGroups({
    book,
    chapter,
    verse,
    entry,
  }: EncyclopediaGroupsSelector): Promise<EncyclopediaGroups> {
    if (!this.#nonce) return NO_GROUPS;
    const bookNum = Canon.bookIdToNumber(book);
    const countQuery = (where: string) =>
      `SELECT handbook, article_key, COUNT(*) AS link_count FROM word_articles WHERE ${where}
       GROUP BY handbook, article_key ORDER BY link_count DESC, handbook, article_key`;
    const [wordRows, verseRows, chapterRows, bookRows] = await Promise.all([
      entry
        ? this.#select(
            `SELECT handbook, article_key, word_count AS link_count FROM entry_articles
             WHERE lexicon = $lexicon AND entry_id = $entryId
             ORDER BY word_count DESC, handbook, article_key`,
            { lexicon: entry.lexicon, entryId: entry.entryId },
          )
        : Promise.resolve([]),
      this.#select(countQuery('book_num = $bookNum AND chapter = $chapter AND verse = $verse'), {
        bookNum,
        chapter,
        verse,
      }),
      this.#select(countQuery('book_num = $bookNum AND chapter = $chapter'), { bookNum, chapter }),
      this.#select(countQuery('book_num = $bookNum'), { bookNum }),
    ]);
    const listed = new Set<string>();
    const toSummaries = (rows: Row[]) =>
      rows.flatMap((row) => {
        const id = articleId(asString(row.handbook), asString(row.article_key));
        const summary = listed.has(id) ? undefined : this.#summary(id, asNumber(row.link_count));
        if (!summary) return [];
        listed.add(id);
        return [summary];
      });
    return {
      word: toSummaries(wordRows),
      verse: toSummaries(verseRows),
      chapter: toSummaries(chapterRows),
      book: toSummaries(bookRows),
    };
  }

  /**
   * The words a verse link in an article points out: the ones it names, or else the words linked to
   * the article in its verses
   */
  async getArticleVerseWords({
    handbook,
    articleKey,
    first,
    last = first,
    marbleWordIds,
  }: EncyclopediaFocusRequest): Promise<string[]> {
    if (marbleWordIds) return [...new Set(marbleWordIds)].sort();
    if (!this.#nonce) return [];
    const rows = await this.#select(
      `SELECT DISTINCT marble_word_id FROM word_articles
       WHERE handbook = $handbook AND article_key = $articleKey
         AND (book_num, chapter, verse) >= ($firstBook, $firstChapter, $firstVerse)
         AND (book_num, chapter, verse) <= ($lastBook, $lastChapter, $lastVerse)
       ORDER BY marble_word_id`,
      {
        handbook,
        articleKey,
        firstBook: Canon.bookIdToNumber(first.book),
        firstChapter: first.chapter,
        firstVerse: first.verse,
        lastBook: Canon.bookIdToNumber(last.book),
        lastChapter: last.chapter,
        lastVerse: last.verse,
      },
    );
    return rows.map((row) => asString(row.marble_word_id));
  }

  async getArticle({
    handbook,
    articleKey,
  }: EncyclopediaArticleKey): Promise<EncyclopediaArticle | undefined> {
    const article = this.#articles.get(articleId(handbook, articleKey));
    const handbookInfo = this.#info.handbooks.find((item) => item.handbook === handbook);
    if (!this.#nonce || !article || !handbookInfo) return undefined;
    const parameters = { handbook, articleKey };
    const [sectionRows, lemmaRows] = await Promise.all([
      this.#select(
        `SELECT seq, kind, heading, subheading, paragraphs FROM sections
         WHERE handbook = $handbook AND article_key = $articleKey ORDER BY seq`,
        parameters,
      ),
      this.#select(
        `SELECT section_seq, language, lemma, transliteration, "references" FROM section_lemmas
         WHERE handbook = $handbook AND article_key = $articleKey ORDER BY section_seq, seq`,
        parameters,
      ),
    ]);
    const sections: EncyclopediaSection[] = sectionRows.map((row) => ({
      kind: asString(row.kind),
      heading: asString(row.heading),
      subheading: asString(row.subheading),
      paragraphs: asStringList(row.paragraphs),
      lemmas: lemmaRows
        .filter((lemma) => asNumber(lemma.section_seq) === asNumber(row.seq))
        .map((lemma) => ({
          language: asString(lemma.language),
          lemma: asString(lemma.lemma),
          transliteration: asString(lemma.transliteration),
          references: asStringList(lemma.references),
        })),
    }));
    const images: { [imageId: string]: EncyclopediaImage } = {};
    sections
      .flatMap(({ paragraphs }) => paragraphs.flatMap(imageIdsIn))
      .forEach((imageId) => {
        const image = this.#images.get(imageId);
        if (image) images[imageId] = this.#toImage(image);
      });
    return {
      handbook,
      articleKey,
      title: article.title,
      handbookTitle: handbookInfo.title,
      attribution: handbookInfo.attribution,
      path: this.#ancestors(article).map((item) => ({
        articleKey: item.articleKey,
        title: item.title,
      })),
      children: (this.#contents.get(handbook) ?? [])
        .filter((item) => item.parentKey === articleKey)
        .map((item) => ({ articleKey: item.articleKey, title: item.title })),
      sections,
      images,
    };
  }

  async getContents({ handbook }: { handbook: string }): Promise<EncyclopediaContentsItem[]> {
    return (this.#contents.get(handbook) ?? []).map(({ articleKey, parentKey, depth, title }) => ({
      articleKey,
      parentKey,
      depth,
      title,
    }));
  }

  async #readHandbooks(): Promise<EncyclopediaHandbook[]> {
    const rows = await this.#select(
      'SELECT handbook, title, short_title, attribution FROM handbooks ORDER BY seq',
      {},
    );
    return rows.map((row) => ({
      handbook: asString(row.handbook),
      title: asString(row.title),
      shortTitle: asString(row.short_title),
      attribution: asString(row.attribution),
    }));
  }

  /** Reads the articles, each article's first lemmas and the images, which every view uses */
  async #readCatalog(): Promise<void> {
    const [articleRows, lemmaRows, imageRows] = await Promise.all([
      this.#select(
        `SELECT handbook, article_key, parent_key, depth, title, thumbnail_image_id FROM articles
         ORDER BY handbook, seq`,
        {},
      ),
      this.#select(
        `SELECT handbook, article_key, lemma FROM section_lemmas
         ORDER BY handbook, article_key, section_seq, seq`,
        {},
      ),
      this.#select(
        `SELECT image_id, file, width, height, copyright, caption, description FROM images
         WHERE file IS NOT NULL`,
        {},
      ),
    ]);
    this.#articles = new Map();
    this.#contents = new Map();
    articleRows.forEach((row) => {
      const article: ArticleRow = {
        handbook: asString(row.handbook),
        articleKey: asString(row.article_key),
        parentKey: asString(row.parent_key),
        depth: asNumber(row.depth),
        title: asString(row.title),
        thumbnailImageId: asString(row.thumbnail_image_id) || undefined,
      };
      this.#articles.set(articleId(article.handbook, article.articleKey), article);
      const contents = this.#contents.get(article.handbook) ?? [];
      contents.push(article);
      this.#contents.set(article.handbook, contents);
    });
    this.#lemmas = new Map();
    lemmaRows.forEach((row) => {
      const id = articleId(asString(row.handbook), asString(row.article_key));
      const lemmas = this.#lemmas.get(id) ?? [];
      const lemma = asString(row.lemma);
      if (lemmas.length < SUMMARY_LEMMA_COUNT && lemma && !lemmas.includes(lemma))
        lemmas.push(lemma);
      this.#lemmas.set(id, lemmas);
    });
    this.#images = new Map(
      imageRows.map((row) => [
        asString(row.image_id),
        {
          imageId: asString(row.image_id),
          file: asString(row.file),
          width: asNumber(row.width),
          height: asNumber(row.height),
          copyright: asString(row.copyright),
          caption: asString(row.caption),
          description: asString(row.description),
        },
      ]),
    );
  }

  /** The articles above one, from the top down */
  #ancestors(article: ArticleRow): ArticleRow[] {
    const ancestors: ArticleRow[] = [];
    let parent = this.#articles.get(articleId(article.handbook, article.parentKey));
    while (parent) {
      ancestors.unshift(parent);
      parent = this.#articles.get(articleId(parent.handbook, parent.parentKey));
    }
    return ancestors;
  }

  #summary(id: string, linkCount: number): EncyclopediaArticleSummary | undefined {
    const article = this.#articles.get(id);
    if (!article) return undefined;
    const thumbnail = article.thumbnailImageId && this.#images.get(article.thumbnailImageId);
    return {
      handbook: article.handbook,
      articleKey: article.articleKey,
      title: article.title,
      path: this.#ancestors(article).map(({ title }) => title),
      lemmas: this.#lemmas.get(id) ?? [],
      ...(thumbnail && {
        thumbnailUrl: `${this.#imagesUrl}/thumbnails/${encodeURIComponent(thumbnail.file)}`,
      }),
      linkCount,
    };
  }

  #toImage({ file, ...image }: ImageRow): EncyclopediaImage {
    return { ...image, url: `${this.#imagesUrl}/${encodeURIComponent(file)}` };
  }

  async #select(query: string, parameters: Record<string, string | number>): Promise<Row[]> {
    if (!this.#nonce) return [];
    return papi.database.select(this.#nonce, query, parameters);
  }
}
