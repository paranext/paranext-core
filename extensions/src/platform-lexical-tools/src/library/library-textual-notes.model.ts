import papi, { logger } from '@papi/backend';
import type {
  TextualNote,
  TextualNoteGroups,
  TextualNoteGroupsSelector,
  TextualNoteGuide,
  TextualNoteGuideBlock,
  TextualNoteReading,
  TextualNotesInfo,
  TextualNoteSummary,
} from 'platform-lexical-tools';
import { Canon } from '@sillsdev/scripture';
import { getErrorMessage } from 'platform-bible-utils';

/** The Textual notes package format this model reads */
const SUPPORTED_FORMAT = 'slt-textual-notes';
const SUPPORTED_FORMAT_VERSION = 1;

const NO_PACKAGE: TextualNotesInfo = { isAvailable: false, noteCount: 0 };
const NO_GROUPS: TextualNoteGroups = { word: [], verse: [], chapter: [], book: [] };

/** The language shown when no interface language is one the package has */
const FALLBACK_LANGUAGE = 'en';

const GUIDE_KINDS = new Set<string>(['heading1', 'heading2', 'heading3', 'paragraph', 'item']);

type Row = Record<string, unknown>;

type NoteRow = {
  noteId: string;
  seq: number;
  book: string;
  chapter: number;
  verse: number;
  lastChapter: number;
  lastVerse: number;
  rating?: string;
  preferredSource?: string;
};

type NoteText = { remark: string; suggestion: string };

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asNumber(value: unknown): number {
  return typeof value === 'number' ? value : Number(value ?? 0);
}

function isGuideKind(kind: string): kind is TextualNoteGuideBlock['kind'] {
  return GUIDE_KINDS.has(kind);
}

/** A reading's factors, stored as a JSON array of strings */
function parseFactors(json: string, noteId: string): string[] {
  try {
    const parsed: unknown = JSON.parse(json || '[]');
    return Array.isArray(parsed)
      ? parsed.filter((factor): factor is string => typeof factor === 'string')
      : [];
  } catch {
    logger.warn(`Library: Textual note ${noteId} has unreadable factors`);
    return [];
  }
}

/**
 * The first of `languages` the package has (`fr-CA` counts as `fr`), else English
 *
 * @param available - The languages the package has
 */
export function pickLanguage(available: Set<string>, languages: string[] | undefined): string {
  const found = (languages ?? [])
    .map((language) => language.toLowerCase().split('-')[0])
    .find((language) => available.has(language));
  return found ?? FALLBACK_LANGUAGE;
}

/**
 * Reads the Library's Textual notes package: the HOTTP report's notes on the Old Testament text, in
 * English and French, as the Alignment tool's exporter writes them (format in
 * paratext-source-language-tools/docs/resource-packages.md). The package is read-only. Its notes
 * and their summaries' texts are a few thousand rows, so they are read once when it opens; a note's
 * readings, the links to words and the guide are queried as needed. Without a package every read is
 * empty, so the Library can say so.
 */
export class LibraryTextualNotes {
  #nonce: string | undefined;

  #info: TextualNotesInfo = NO_PACKAGE;

  #languages = new Set<string>([FALLBACK_LANGUAGE]);

  #notes = new Map<string, NoteRow>();

  /** Each note's remark and suggestion, by language */
  #texts = new Map<string, Map<string, NoteText>>();

  /**
   * Opens the package, or remembers that there is none.
   *
   * @param packageUri - `papi-extension:` URI of the package file
   */
  async open(packageUri: string): Promise<void> {
    let nonce: string;
    try {
      nonce = await papi.database.openDatabase(packageUri, { readOnly: true });
    } catch (e) {
      logger.info(`Library: no Textual notes package at ${packageUri} (${getErrorMessage(e)})`);
      return;
    }
    try {
      const rows = await papi.database.select(nonce, 'SELECT key, value FROM package_info');
      const values = new Map(rows.map((row) => [asString(row.key), asString(row.value)]));
      if (values.get('format') !== SUPPORTED_FORMAT)
        throw new Error(`not a Textual notes package (format ${values.get('format')})`);
      if (Number(values.get('format_version')) !== SUPPORTED_FORMAT_VERSION)
        throw new Error(`format version ${values.get('format_version')} is not supported`);
      this.#languages = new Set(
        (values.get('languages') ?? FALLBACK_LANGUAGE).split(',').filter(Boolean),
      );
      this.#nonce = nonce;
      await this.#readCatalog();
      this.#info = { isAvailable: true, noteCount: this.#notes.size };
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

  async getInfo(): Promise<TextualNotesInfo> {
    return this.#info;
  }

  async getGroups({
    book,
    chapter,
    verse,
    marbleWordId,
    languages,
  }: TextualNoteGroupsSelector): Promise<TextualNoteGroups> {
    if (!this.#nonce) return NO_GROUPS;
    const bookNum = Canon.bookIdToNumber(book);
    if (bookNum <= 0) return NO_GROUPS;
    const noteQuery = (where: string) =>
      `SELECT DISTINCT w.note_id, n.seq FROM note_words w JOIN notes n USING (note_id)
       WHERE ${where} ORDER BY n.seq`;
    const [wordRows, verseRows, chapterRows, bookRows] = await Promise.all([
      marbleWordId
        ? this.#select(noteQuery('w.marble_word_id = $marbleWordId'), { marbleWordId })
        : Promise.resolve([]),
      this.#select(
        noteQuery('w.book_num = $bookNum AND w.chapter = $chapter AND w.verse = $verse'),
        { bookNum, chapter, verse },
      ),
      this.#select(noteQuery('w.book_num = $bookNum AND w.chapter = $chapter'), {
        bookNum,
        chapter,
      }),
      this.#select(noteQuery('w.book_num = $bookNum'), { bookNum }),
    ]);
    const language = pickLanguage(this.#languages, languages);
    const listed = new Set<string>();
    const toSummaries = (rows: Row[]) =>
      rows.flatMap((row) => {
        const note = this.#notes.get(asString(row.note_id));
        if (!note || listed.has(note.noteId)) return [];
        listed.add(note.noteId);
        return [this.#summary(note, language)];
      });
    return {
      word: toSummaries(wordRows),
      verse: toSummaries(verseRows),
      chapter: toSummaries(chapterRows),
      book: toSummaries(bookRows),
    };
  }

  async getNote({
    noteId,
    languages,
  }: {
    noteId: string;
    languages?: string[];
  }): Promise<TextualNote | undefined> {
    const note = this.#notes.get(noteId);
    if (!this.#nonce || !note) return undefined;
    const [readingRows, literalRows, versionRows, wordRows] = await Promise.all([
      this.#select(
        'SELECT seq, source, rating, factors FROM readings WHERE note_id = $noteId ORDER BY seq',
        { noteId },
      ),
      this.#select(
        'SELECT reading_seq, language, literal FROM reading_texts WHERE note_id = $noteId',
        { noteId },
      ),
      this.#select(
        `SELECT reading_seq, version, rendering FROM reading_versions WHERE note_id = $noteId
         ORDER BY reading_seq, seq`,
        { noteId },
      ),
      this.#select(
        'SELECT marble_word_id FROM note_words WHERE note_id = $noteId ORDER BY marble_word_id',
        { noteId },
      ),
    ]);
    const summary = this.#summary(note, pickLanguage(this.#languages, languages));
    const literals = new Map<string, string>();
    literalRows.forEach((row) =>
      literals.set(`${asNumber(row.reading_seq)} ${asString(row.language)}`, asString(row.literal)),
    );
    const readings = readingRows.map((row): TextualNoteReading => {
      const seq = asNumber(row.seq);
      const rating = asString(row.rating);
      const literal =
        literals.get(`${seq} ${summary.language}`) ?? literals.get(`${seq} ${FALLBACK_LANGUAGE}`);
      return {
        source: asString(row.source),
        ...(rating && { rating }),
        factors: parseFactors(asString(row.factors), noteId),
        ...(literal && { literal }),
        versions: versionRows
          .filter((version) => asNumber(version.reading_seq) === seq)
          .map((version) => ({
            version: asString(version.version),
            rendering: asString(version.rendering),
          })),
      };
    });
    const remark = this.#text(noteId, summary.language)?.remark;
    return {
      ...summary,
      ...(remark && { remark }),
      readings,
      marbleWordIds: wordRows.map((row) => asString(row.marble_word_id)),
    };
  }

  /** The words a note is about, for windows that point them out */
  async getNoteWords(noteId: string): Promise<string[]> {
    if (!this.#nonce || !this.#notes.has(noteId)) return [];
    const rows = await this.#select(
      'SELECT marble_word_id FROM note_words WHERE note_id = $noteId ORDER BY marble_word_id',
      { noteId },
    );
    return rows.map((row) => asString(row.marble_word_id));
  }

  async getGuide({ languages }: { languages?: string[] }): Promise<TextualNoteGuide | undefined> {
    if (!this.#nonce) return undefined;
    const language = pickLanguage(this.#languages, languages);
    let rows = await this.#select(
      'SELECT document, kind, key, text FROM guide WHERE language = $language ORDER BY document, seq',
      { language },
    );
    if (rows.length === 0 && language !== FALLBACK_LANGUAGE)
      rows = await this.#select(
        'SELECT document, kind, key, text FROM guide WHERE language = $language ORDER BY document, seq',
        { language: FALLBACK_LANGUAGE },
      );
    if (rows.length === 0) return undefined;
    const blocks = (document: string) =>
      rows.flatMap((row): TextualNoteGuideBlock[] => {
        const kind = asString(row.kind);
        if (asString(row.document) !== document || !isGuideKind(kind)) return [];
        const key = asString(row.key);
        return [{ kind, ...(key && { key }), text: asString(row.text) }];
      });
    return { language, ratings: blocks('ratings'), factors: blocks('factors') };
  }

  /** Reads the notes and their remarks and suggestions, which every list uses */
  async #readCatalog(): Promise<void> {
    const [noteRows, textRows] = await Promise.all([
      this.#select(
        `SELECT note_id, seq, book_num, chapter, verse, last_chapter, last_verse, rating,
         preferred_source FROM notes ORDER BY seq`,
        {},
      ),
      this.#select('SELECT note_id, language, remark, suggestion FROM note_texts', {}),
    ]);
    this.#notes = new Map();
    noteRows.forEach((row) => {
      const book = Canon.bookNumberToId(asNumber(row.book_num), '');
      if (!book) return;
      const rating = asString(row.rating);
      const preferredSource = asString(row.preferred_source);
      const noteId = asString(row.note_id);
      this.#notes.set(noteId, {
        noteId,
        seq: asNumber(row.seq),
        book,
        chapter: asNumber(row.chapter),
        verse: asNumber(row.verse),
        lastChapter: asNumber(row.last_chapter),
        lastVerse: asNumber(row.last_verse),
        ...(rating && { rating }),
        ...(preferredSource && { preferredSource }),
      });
    });
    this.#texts = new Map();
    textRows.forEach((row) => {
      const noteId = asString(row.note_id);
      const texts = this.#texts.get(noteId) ?? new Map<string, NoteText>();
      texts.set(asString(row.language), {
        remark: asString(row.remark),
        suggestion: asString(row.suggestion),
      });
      this.#texts.set(noteId, texts);
    });
  }

  /** The note's texts in `language`, else in English */
  #text(noteId: string, language: string): NoteText | undefined {
    const texts = this.#texts.get(noteId);
    return texts?.get(language) ?? texts?.get(FALLBACK_LANGUAGE);
  }

  #summary(note: NoteRow, language: string): TextualNoteSummary {
    const texts = this.#texts.get(note.noteId);
    const shownLanguage = texts?.has(language) ? language : FALLBACK_LANGUAGE;
    return {
      noteId: note.noteId,
      book: note.book,
      chapter: note.chapter,
      verse: note.verse,
      lastChapter: note.lastChapter,
      lastVerse: note.lastVerse,
      ...(note.rating && { rating: note.rating }),
      ...(note.preferredSource && { preferredSource: note.preferredSource }),
      suggestion: this.#text(note.noteId, language)?.suggestion ?? '',
      language: shownLanguage,
    };
  }

  async #select(query: string, parameters: Record<string, string | number>): Promise<Row[]> {
    if (!this.#nonce) return [];
    return papi.database.select(this.#nonce, query, parameters);
  }
}
