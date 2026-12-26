import papi, { logger } from '@papi/backend';
import type {
  ImageDetails,
  ImageGroups,
  ImageGroupsSelector,
  ImageSetInfo,
  ImageSetKind,
  ImageSummary,
} from 'platform-lexical-tools';
import { Canon } from '@sillsdev/scripture';
import { getErrorMessage } from 'platform-bible-utils';
import { compactReferenceTitle } from '../utils/reference-title.utils';

/** The Image set package format this model reads */
const SUPPORTED_FORMAT = 'slt-image-set';
const SUPPORTED_FORMAT_VERSION = 1;

const NO_PACKAGE: ImageSetInfo = { isAvailable: false, imageCount: 0, mapCount: 0 };
const NO_GROUPS: ImageGroups = { word: [], verse: [], chapter: [], book: [] };

/** The language whose texts are shown when none of the interface languages has any */
const FALLBACK_LANGUAGE = 'en';

type Row = Record<string, unknown>;

type ImageRow = {
  marbleImageId: string;
  type: string;
  collection: string;
  file: string;
  width: number;
  height: number;
  copyright: string;
};

type TextRow = { title: string; description: string; subject: string; tags: string };

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asNumber(value: unknown): number {
  return typeof value === 'number' ? value : Number(value ?? 0);
}

/**
 * The texts in the first of `languages` that has any, matching `zh-Hans` to `zh-Hans` and `pt-BR`
 * to `pt`, else English, else whichever language there is
 */
function pickTexts(
  texts: Map<string, TextRow> | undefined,
  languages: string[] | undefined,
): { language: string; texts: TextRow } | undefined {
  if (!texts || texts.size === 0) return undefined;
  const lowerCased = new Map(
    [...texts.keys()].map((language) => [language.toLowerCase(), language]),
  );
  const wanted = [...(languages ?? []), FALLBACK_LANGUAGE];
  const found = wanted
    .flatMap((language) => {
      const lower = language.toLowerCase();
      return [lower, lower.split('-')[0]];
    })
    .map((language) => lowerCased.get(language))
    .find((language) => language !== undefined);
  const language = found ?? [...texts.keys()][0];
  const picked = texts.get(language);
  return picked && { language, texts: picked };
}

/**
 * The language ending of an image made in several languages (`BOT-0021_altar_en`, `…_hans`,
 * `…_hant`, `…_sp`, `…_prt`): the same picture with its labels in another language, each its own
 * image
 */
const LANGUAGE_ENDING = /_(en|hans|hant|sp|es|prt|pt)$/i;
const ENDING_LANGUAGE: Record<string, string> = {
  en: 'en',
  hans: 'zh-Hans',
  hant: 'zh-Hant',
  sp: 'es',
  es: 'es',
  prt: 'pt',
  pt: 'pt',
};

/**
 * The picture an image is a language version of (its id without the language ending), and its
 * language
 */
function imageVersion(marbleImageId: string): { picture: string; language: string | undefined } {
  const match = LANGUAGE_ENDING.exec(marbleImageId);
  if (!match) return { picture: marbleImageId, language: undefined };
  return {
    picture: marbleImageId.slice(0, match.index),
    language: ENDING_LANGUAGE[match[1].toLowerCase()],
  };
}

/**
 * Of the language versions of one picture, the one to show: the first of `languages` there is
 * (`zh-Hans` matches `zh-Hans`, `pt-BR` matches `pt`), else English, else the one without a
 * language ending, else the first
 */
function pickVersion(marbleImageIds: string[], languages: string[] | undefined): string {
  if (marbleImageIds.length < 2) return marbleImageIds[0];
  const byLanguage = new Map<string, string>();
  let plain: string | undefined;
  marbleImageIds.forEach((marbleImageId) => {
    const { language } = imageVersion(marbleImageId);
    if (language === undefined) plain ??= marbleImageId;
    else if (!byLanguage.has(language.toLowerCase()))
      byLanguage.set(language.toLowerCase(), marbleImageId);
  });
  const wanted = (languages ?? []).flatMap((language) => {
    const lower = language.toLowerCase();
    return [lower, lower.split('-')[0]];
  });
  const found = wanted.map((language) => byLanguage.get(language)).find((id) => id !== undefined);
  return found ?? byLanguage.get(FALLBACK_LANGUAGE) ?? plain ?? marbleImageIds[0];
}

function isOfKind(image: ImageRow, kind: ImageSetKind): boolean {
  return (image.type === 'MAP') === (kind === 'maps');
}

/**
 * The title an image is shown with: its own, written compactly where it is only Bible references
 * (Biblica's maps), or its id where it has none
 */
function imageTitle(title: string | undefined, marbleImageId: string): string {
  if (!title) return marbleImageId;
  return compactReferenceTitle(title) ?? title;
}

/**
 * Reads the Library's Image set package: the open images and maps of the MARBLE image set, as
 * marble-image-metadata's exporter writes them (format in
 * paratext-source-language-tools/docs/resource-packages.md). The package is read-only. Its images
 * and their texts are a few thousand rows, so they are read once when it opens; only the links to
 * words and verses are queried as needed. Without a package every read is empty, so the Library can
 * say so.
 */
export class LibraryImageSet {
  #nonce: string | undefined;

  #info: ImageSetInfo = NO_PACKAGE;

  /** `papi-extension:` URL of the folder holding the package's images */
  #imagesUrl = '';

  #images = new Map<string, ImageRow>();

  #texts = new Map<string, Map<string, TextRow>>();

  /**
   * Opens the package, or remembers that there is none.
   *
   * @param packageUri - `papi-extension:` URI of the package file; its images are in `images/`
   *   beside it
   */
  async open(packageUri: string): Promise<void> {
    this.#imagesUrl = `${packageUri.slice(0, packageUri.lastIndexOf('/'))}/images`;
    let nonce: string;
    try {
      nonce = await papi.database.openDatabase(packageUri, { readOnly: true });
    } catch (e) {
      logger.info(`Library: no Image set package at ${packageUri} (${getErrorMessage(e)})`);
      return;
    }
    try {
      const rows = await papi.database.select(nonce, 'SELECT key, value FROM package_info');
      const values = new Map(rows.map((row) => [asString(row.key), asString(row.value)]));
      if (values.get('format') !== SUPPORTED_FORMAT)
        throw new Error(`not an Image set package (format ${values.get('format')})`);
      if (Number(values.get('format_version')) !== SUPPORTED_FORMAT_VERSION)
        throw new Error(`format version ${values.get('format_version')} is not supported`);
      this.#nonce = nonce;
      await this.#readCatalog();
      const images = [...this.#images.values()];
      this.#info = {
        isAvailable: true,
        imageCount: images.filter((image) => isOfKind(image, 'images')).length,
        mapCount: images.filter((image) => isOfKind(image, 'maps')).length,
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

  async getInfo(): Promise<ImageSetInfo> {
    return this.#info;
  }

  /**
   * `papi-extension:` URLs of the image and its thumbnail in the package's folder. They are given
   * whether or not a package is installed, so a picture that cannot be loaded shows as a
   * placeholder.
   */
  getImageUrls(file: string): { url: string; thumbnailUrl: string } {
    const name = encodeURIComponent(file);
    return {
      url: `${this.#imagesUrl}/${name}`,
      thumbnailUrl: `${this.#imagesUrl}/thumbnails/${name}`,
    };
  }

  async getGroups({
    kind,
    book,
    chapter,
    verse,
    entry,
    languages,
  }: ImageGroupsSelector): Promise<ImageGroups> {
    if (!this.#nonce) return NO_GROUPS;
    const bookNum = Canon.bookIdToNumber(book);
    const countQuery = (where: string) =>
      `SELECT marble_image_id, COUNT(*) AS link_count FROM image_references WHERE ${where}
       GROUP BY marble_image_id ORDER BY link_count DESC, marble_image_id`;
    const [wordRows, verseRows, chapterRows, bookRows] = await Promise.all([
      entry
        ? this.#select(
            `SELECT marble_image_id, word_count AS link_count FROM entry_images
             WHERE lexicon = $lexicon AND entry_id = $entryId
             ORDER BY word_count DESC, marble_image_id`,
            { lexicon: entry.lexicon, entryId: entry.entryId },
          )
        : Promise.resolve([]),
      this.#select(
        countQuery(
          `book_num = $bookNum
           AND (first_chapter < $chapter OR (first_chapter = $chapter AND first_verse <= $verse))
           AND (last_chapter > $chapter OR (last_chapter = $chapter AND last_verse >= $verse))`,
        ),
        { bookNum, chapter, verse },
      ),
      this.#select(
        countQuery(
          'book_num = $bookNum AND first_chapter <= $chapter AND last_chapter >= $chapter',
        ),
        { bookNum, chapter },
      ),
      this.#select(countQuery('book_num = $bookNum'), { bookNum }),
    ]);
    // A picture made in several languages is listed once, in the interface language, at the first
    // level it is linked at
    const listed = new Set<string>();
    const toSummaries = (rows: Row[]) => {
      const versions = new Map<string, { marbleImageIds: string[]; linkCount: number }>();
      rows.forEach((row) => {
        const marbleImageId = asString(row.marble_image_id);
        const image = this.#images.get(marbleImageId);
        if (!image || !isOfKind(image, kind)) return;
        const { picture } = imageVersion(marbleImageId);
        if (listed.has(picture)) return;
        const found = versions.get(picture);
        if (found) found.marbleImageIds.push(marbleImageId);
        else
          versions.set(picture, {
            marbleImageIds: [marbleImageId],
            linkCount: asNumber(row.link_count),
          });
      });
      return [...versions.entries()].flatMap(([picture, { marbleImageIds, linkCount }]) => {
        listed.add(picture);
        const image = this.#images.get(pickVersion(marbleImageIds, languages));
        return image ? [this.#summary(image, linkCount, languages)] : [];
      });
    };
    return {
      word: toSummaries(wordRows),
      verse: toSummaries(verseRows),
      chapter: toSummaries(chapterRows),
      book: toSummaries(bookRows),
    };
  }

  async getDetails({
    marbleImageId,
    languages,
  }: {
    marbleImageId: string;
    languages?: string[];
  }): Promise<ImageDetails | undefined> {
    const image = this.#images.get(marbleImageId);
    if (!this.#nonce || !image) return undefined;
    const referenceRows = await this.#select(
      `SELECT first_word_id, last_word_id FROM image_references
       WHERE marble_image_id = $marbleImageId ORDER BY first_word_id, last_word_id`,
      { marbleImageId },
    );
    const picked = pickTexts(this.#texts.get(marbleImageId), languages);
    return {
      marbleImageId,
      type: image.type,
      collection: image.collection,
      url: this.getImageUrls(image.file).url,
      width: image.width,
      height: image.height,
      copyright: image.copyright,
      language: picked?.language ?? FALLBACK_LANGUAGE,
      title: imageTitle(picked?.texts.title, marbleImageId),
      description: picked?.texts.description ?? '',
      subject: picked?.texts.subject ?? '',
      tags: picked?.texts.tags ?? '',
      references: referenceRows.map((row) => ({
        first: asString(row.first_word_id),
        last: asString(row.last_word_id),
      })),
    };
  }

  /** Reads the images that have a file, and their texts, which every view uses */
  async #readCatalog(): Promise<void> {
    const [imageRows, textRows] = await Promise.all([
      this.#select(
        `SELECT marble_image_id, type, collection, file, width, height, copyright FROM images
         WHERE file IS NOT NULL`,
        {},
      ),
      this.#select(
        'SELECT marble_image_id, language, title, description, subject, tags FROM image_texts',
        {},
      ),
    ]);
    this.#images = new Map(
      imageRows.map((row) => [
        asString(row.marble_image_id),
        {
          marbleImageId: asString(row.marble_image_id),
          type: asString(row.type),
          collection: asString(row.collection),
          file: asString(row.file),
          width: asNumber(row.width),
          height: asNumber(row.height),
          copyright: asString(row.copyright),
        },
      ]),
    );
    this.#texts = new Map();
    textRows.forEach((row) => {
      const marbleImageId = asString(row.marble_image_id);
      const texts = this.#texts.get(marbleImageId) ?? new Map<string, TextRow>();
      texts.set(asString(row.language), {
        title: asString(row.title),
        description: asString(row.description),
        subject: asString(row.subject),
        tags: asString(row.tags),
      });
      this.#texts.set(marbleImageId, texts);
    });
  }

  #summary(image: ImageRow, linkCount: number, languages: string[] | undefined): ImageSummary {
    const picked = pickTexts(this.#texts.get(image.marbleImageId), languages);
    return {
      marbleImageId: image.marbleImageId,
      title: imageTitle(picked?.texts.title, image.marbleImageId),
      thumbnailUrl: this.getImageUrls(image.file).thumbnailUrl,
      linkCount,
    };
  }

  async #select(query: string, parameters: Record<string, string | number>): Promise<Row[]> {
    if (!this.#nonce) return [];
    return papi.database.select(this.#nonce, query, parameters);
  }
}
