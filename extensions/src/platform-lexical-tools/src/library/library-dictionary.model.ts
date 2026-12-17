import papi, { logger } from '@papi/backend';
import type {
  LibraryDomain,
  LibraryDomainKey,
  LibraryDomainMeaning,
  LibraryDomainMeanings,
  LibraryDomainMeaningsSelector,
  LibraryDomainSummary,
  LibraryEntry,
  LibraryEntryKey,
  LibraryEntryList,
  LibraryEntryListSelector,
  LibraryEntrySummary,
  LibraryLexicon,
  LibraryMeaning,
  LibraryOccurrence,
  LibraryPackageInfo,
  LibraryVerseSelector,
  LibraryOccurrenceSelector,
  LibraryWordOccurrence,
  LibraryWordTarget,
} from 'platform-lexical-tools';
import { Canon } from '@sillsdev/scripture';
import { getErrorMessage } from 'platform-bible-utils';
import { CONTEXTUAL_DOMAIN_LABEL_EDGE, toContextualDomainLabel } from '../utils/domain-label.utils';

/** The Dictionary package format this model reads */
const SUPPORTED_FORMAT = 'slt-dictionary';
const SUPPORTED_FORMAT_VERSION = 1;

const DEFAULT_LIST_COUNT = 100;
const MAX_LIST_COUNT = 1000;

const NO_PACKAGE: LibraryPackageInfo = { isAvailable: false, lexicons: [] };

type Row = Record<string, unknown>;

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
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

function isLexicon(value: string): value is LibraryLexicon {
  return value === 'SDBH' || value === 'SDBG';
}

/** The dictionary a Source text word's language is in: SDBG for Greek, SDBH otherwise */
function lexiconForLanguage(sourceLanguage: string): LibraryLexicon {
  return sourceLanguage === 'grc' ? 'SDBG' : 'SDBH';
}

/**
 * A lemma without accents or vowel points, in lower case: the package's `lemma_key`. It must match
 * the exporter's NFD-and-strip-combining-marks rule, or lemma lookups and filters miss.
 */
export function toLemmaKey(lemma: string): string {
  return lemma.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Adds each gloss once, keeping the order they are given in */
function addGlosses(glosses: string[], more: string[]): void {
  more.forEach((gloss) => {
    if (!glosses.includes(gloss)) glosses.push(gloss);
  });
}

function toTarget(
  lexicon: LibraryLexicon,
  entryId: string,
  lexicalMeaningId: string,
  contextualMeaningId: string | undefined,
): LibraryWordTarget {
  return {
    lexicon,
    entryId,
    lexicalMeaningId,
    ...(contextualMeaningId && { contextualMeaningId }),
  };
}

/**
 * SDBH's lexical domain codes nest by groups of three digits: `002001003` (Kin) is under `002001`,
 * which is under `002`. SDBG's Louw–Nida domain codes are all three digits, so none nests.
 */
const DOMAIN_CODE_STEP = 3;

/** The codes above a lexical domain and the domain's own, from the top down: `002`, `002001` … */
function domainCodePath(code: string): string[] {
  const path: string[] = [];
  for (let length = DOMAIN_CODE_STEP; length <= code.length; length += DOMAIN_CODE_STEP)
    path.push(code.slice(0, length));
  return path;
}

/**
 * The lexical meanings in a domain, as a query fragment over the meanings' domains. Parameters:
 * `$lexicon` and `$code`, and `$label` for a contextual domain.
 */
function domainHitsQuery({ kind }: LibraryDomainKey): string {
  if (kind === 'lexical')
    return `SELECT DISTINCT d.meaning_id FROM meaning_domains d
      JOIN meanings m ON m.lexicon = d.lexicon AND m.meaning_id = d.meaning_id
      WHERE d.lexicon = $lexicon AND d.kind = 'semantic' AND m.kind = 'LEX'
        AND substr(d.code, 1, length($code)) = $code`;
  // A contextual domain is a lexical meaning's core domain, or a domain of one of its contextual
  // meanings. Only contextual meanings carry contextual domains without a code; SDBH sometimes
  // writes a coded domain that way too, so a domain is found by its code or by its label, which
  // name one another one to one.
  const matches = `(($code <> '' AND d.code = $code)
      OR trim(d.label, '${CONTEXTUAL_DOMAIN_LABEL_EDGE}') = $label)`;
  return `SELECT d.meaning_id FROM meaning_domains d
      WHERE d.lexicon = $lexicon AND d.kind = 'core' AND ${matches}
    UNION
    SELECT m.lexical_meaning_id FROM meaning_domains d
      JOIN meanings m ON m.lexicon = d.lexicon AND m.meaning_id = d.meaning_id
      WHERE d.lexicon = $lexicon AND d.kind = 'semantic' AND m.kind <> 'LEX' AND ${matches}`;
}

/** Groups rows of (entry_id, lemma, glosses), ordered by entry, into one summary per entry */
function toSummaries(lexicon: LibraryLexicon, rows: Row[]): LibraryEntrySummary[] {
  const summaries: LibraryEntrySummary[] = [];
  rows.forEach((row) => {
    const entryId = asString(row.entry_id);
    let summary = summaries.at(-1);
    if (summary?.entryId !== entryId) {
      summary = { lexicon, entryId, lemma: asString(row.lemma), glosses: [] };
      summaries.push(summary);
    }
    addGlosses(summary.glosses, asStringList(row.glosses));
  });
  return summaries;
}

/**
 * Reads the Library's Dictionary package: SDBH and SDBG in one language, as the Alignment tool's
 * exporter writes them (format in paratext-source-language-tools/docs/resource-packages.md). The
 * package is read-only. Without a package every read is empty, so the Library can say so.
 */
export class LibraryDictionary {
  #nonce: string | undefined;

  #info: LibraryPackageInfo = NO_PACKAGE;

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
      logger.info(`Library: no Dictionary package at ${packageUri} (${getErrorMessage(e)})`);
      return;
    }
    try {
      const rows = await papi.database.select(nonce, 'SELECT key, value FROM package_info');
      const values = new Map(rows.map((row) => [asString(row.key), asString(row.value)]));
      if (values.get('format') !== SUPPORTED_FORMAT)
        throw new Error(`not a Dictionary package (format ${values.get('format')})`);
      if (Number(values.get('format_version')) !== SUPPORTED_FORMAT_VERSION)
        throw new Error(`format version ${values.get('format_version')} is not supported`);
      this.#nonce = nonce;
      this.#info = {
        isAvailable: true,
        language: values.get('language'),
        lexicons: (values.get('lexicons') ?? '').split(',').filter(isLexicon),
      };
    } catch (e) {
      logger.warn(`Library: cannot read ${packageUri}: ${getErrorMessage(e)}`);
      await papi.database.closeDatabase(nonce);
    }
  }

  async dispose(): Promise<boolean> {
    if (this.#nonce) await papi.database.closeDatabase(this.#nonce);
    this.#nonce = undefined;
    this.#info = NO_PACKAGE;
    return true;
  }

  async getPackageInfo(): Promise<LibraryPackageInfo> {
    return this.#info;
  }

  async getEntry({ lexicon, entryId }: LibraryEntryKey): Promise<LibraryEntry | undefined> {
    const parameters = { $lexicon: lexicon, $entry: entryId };
    const [entryRow] = await this.#select(
      'SELECT lemma, strongs, alternative_lemmas, authors FROM entries WHERE lexicon = $lexicon AND entry_id = $entry',
      parameters,
    );
    if (!entryRow) return undefined;

    const [noteRows, formRows, meaningRows, domainRows, occurrenceRows] = await Promise.all([
      this.#select(
        'SELECT caller, text FROM entry_notes WHERE lexicon = $lexicon AND entry_id = $entry ORDER BY CAST(caller AS INTEGER)',
        parameters,
      ),
      this.#select(
        // `*` so that a package built before `related_names` was added still reads
        'SELECT * FROM forms WHERE lexicon = $lexicon AND entry_id = $entry ORDER BY seq',
        parameters,
      ),
      this.#select(
        'SELECT * FROM meanings WHERE lexicon = $lexicon AND entry_id = $entry ORDER BY seq',
        parameters,
      ),
      this.#select(
        // `d.*` so that a package built before `parent_code` was added still reads
        `SELECT d.* FROM meaning_domains d
         JOIN meanings m ON m.lexicon = d.lexicon AND m.meaning_id = d.meaning_id
         WHERE m.lexicon = $lexicon AND m.entry_id = $entry ORDER BY d.kind, d.seq`,
        parameters,
      ),
      this.#select(
        `SELECT o.meaning_id, o.book, o.chapter, o.verse, o.note_caller FROM occurrences o
         JOIN meanings m ON m.lexicon = o.lexicon AND m.meaning_id = o.meaning_id
         WHERE m.lexicon = $lexicon AND m.entry_id = $entry ORDER BY o.book_num, o.chapter, o.verse`,
        parameters,
      ),
    ]);

    const domains = new Map<string, { semantic: LibraryDomain[]; core: LibraryDomain[] }>();
    domainRows.forEach((row) => {
      const id = asString(row.meaning_id);
      const forMeaning = domains.get(id) ?? { semantic: [], core: [] };
      const parentLabel = asOptionalString(row.parent_label);
      const parentCode = asOptionalString(row.parent_code);
      const domain: LibraryDomain = {
        code: asString(row.code),
        label: asString(row.label),
        ...(parentLabel && { parentLabel }),
        ...(parentLabel && parentCode && { parentCode }),
      };
      (row.kind === 'core' ? forMeaning.core : forMeaning.semantic).push(domain);
      domains.set(id, forMeaning);
    });

    const occurrences = new Map<string, LibraryOccurrence[]>();
    occurrenceRows.forEach((row) => {
      const id = asString(row.meaning_id);
      const noteCaller = asOptionalString(row.note_caller);
      const list = occurrences.get(id) ?? [];
      list.push({
        book: asString(row.book),
        chapter: asNumber(row.chapter),
        verse: asNumber(row.verse),
        ...(noteCaller && { noteCaller }),
      });
      occurrences.set(id, list);
    });

    const toMeaning = (row: Row): LibraryMeaning => {
      const id = asString(row.meaning_id);
      const kind = asString(row.kind);
      const letter = asOptionalString(row.letter);
      const code = asOptionalString(row.code);
      const definition = asOptionalString(row.definition);
      const longDefinition = asOptionalString(row.long_definition);
      const comment = asOptionalString(row.comment);
      return {
        id,
        kind: kind === 'CON' || kind === 'VAL' || kind === 'COL' ? kind : 'LEX',
        ...(letter && { letter }),
        ...(code && { code }),
        indent: asNumber(row.indent),
        ...(definition && { definition }),
        ...(longDefinition && { longDefinition }),
        glosses: asStringList(row.glosses),
        ...(comment && { comment }),
        forms: asStringList(row.forms),
        valency: asStringList(row.valency),
        collocations: asStringList(row.collocations),
        synonyms: asStringList(row.synonyms),
        antonyms: asStringList(row.antonyms),
        domains: domains.get(id)?.semantic ?? [],
        coreDomains: domains.get(id)?.core ?? [],
        occurrenceCount: asNumber(row.occurrence_count),
        occurrences: occurrences.get(id) ?? [],
        isFallback: asNumber(row.is_fallback) === 1,
        contextualMeanings: [],
      };
    };

    const lexicalMeanings = new Map<string, LibraryMeaning>();
    const meaningsByForm = new Map<number, LibraryMeaning[]>();
    meaningRows.forEach((row) => {
      const meaning = toMeaning(row);
      const lexicalMeaningId = asOptionalString(row.lexical_meaning_id);
      if (lexicalMeaningId) {
        lexicalMeanings.get(lexicalMeaningId)?.contextualMeanings.push(meaning);
        return;
      }
      lexicalMeanings.set(meaning.id, meaning);
      const formId = asNumber(row.form_id);
      meaningsByForm.set(formId, [...(meaningsByForm.get(formId) ?? []), meaning]);
    });

    return {
      lexicon,
      entryId,
      lemma: asString(entryRow.lemma),
      strongs: asStringList(entryRow.strongs),
      alternativeLemmas: asStringList(entryRow.alternative_lemmas),
      authors: asStringList(entryRow.authors),
      notes: noteRows.map((row) => ({ caller: asString(row.caller), text: asString(row.text) })),
      forms: formRows.map((row) => ({
        partsOfSpeech: asStringList(row.parts_of_speech),
        relatedLemmas: asStringList(row.related_lemmas),
        relatedNames: asStringList(row.related_names),
        meanings: meaningsByForm.get(asNumber(row.form_id)) ?? [],
      })),
    };
  }

  async getEntryByLemma({
    lexicon,
    lemma,
  }: {
    lexicon: LibraryLexicon;
    lemma: string;
  }): Promise<LibraryEntryKey | undefined> {
    const [exact] = await this.#select(
      'SELECT entry_id FROM entries WHERE lexicon = $lexicon AND lemma = $lemma ORDER BY entry_id LIMIT 1',
      { $lexicon: lexicon, $lemma: lemma.normalize('NFC') },
    );
    const [row] = exact
      ? [exact]
      : await this.#select(
          'SELECT entry_id FROM entries WHERE lexicon = $lexicon AND lemma_key = $key ORDER BY entry_id LIMIT 1',
          { $lexicon: lexicon, $key: toLemmaKey(lemma) },
        );
    return row ? { lexicon, entryId: asString(row.entry_id) } : undefined;
  }

  async getEntryList({
    lexicon,
    filter,
    start = 0,
    count = DEFAULT_LIST_COUNT,
  }: LibraryEntryListSelector): Promise<LibraryEntryList> {
    const key = filter ? toLemmaKey(filter) : '';
    // `substr` rather than LIKE: a lemma key can contain `%` or `_` only in theory, but LIKE also
    // folds ASCII case, which the key already did
    const where = 'lexicon = $lexicon AND substr(lemma_key, 1, length($key)) = $key';
    const parameters = { $lexicon: lexicon, $key: key };
    const [totalRow] = await this.#select(
      `SELECT count(*) AS total FROM entries WHERE ${where}`,
      parameters,
    );
    const rows = await this.#select(
      `SELECT e.entry_id, e.lemma, m.glosses FROM
         (SELECT entry_id, lemma FROM entries WHERE ${where} ORDER BY entry_id LIMIT $count OFFSET $start) e
       LEFT JOIN meanings m ON m.lexicon = $lexicon AND m.entry_id = e.entry_id AND m.kind = 'LEX'
       ORDER BY e.entry_id, m.seq`,
      {
        ...parameters,
        $count: Math.max(0, Math.min(count, MAX_LIST_COUNT)),
        $start: Math.max(0, start),
      },
    );
    return { total: asNumber(totalRow?.total), entries: toSummaries(lexicon, rows) };
  }

  async getDomains({ lexicon }: { lexicon: LibraryLexicon }): Promise<LibraryDomainSummary[]> {
    const [lexicalRows, contextualRows] = await Promise.all([
      this.#select(
        `SELECT DISTINCT d.code, d.label, d.meaning_id FROM meaning_domains d
         JOIN meanings m ON m.lexicon = d.lexicon AND m.meaning_id = d.meaning_id
         WHERE d.lexicon = $lexicon AND d.kind = 'semantic' AND m.kind = 'LEX' AND d.code <> ''`,
        { $lexicon: lexicon },
      ),
      this.#select(
        `SELECT d.code, d.label, d.meaning_id AS lexical_meaning_id FROM meaning_domains d
           WHERE d.lexicon = $lexicon AND d.kind = 'core'
         UNION
         SELECT d.code, d.label, m.lexical_meaning_id FROM meaning_domains d
           JOIN meanings m ON m.lexicon = d.lexicon AND m.meaning_id = d.meaning_id
           WHERE d.lexicon = $lexicon AND d.kind = 'semantic' AND m.kind <> 'LEX'`,
        { $lexicon: lexicon },
      ),
    ]);

    // A lexical domain counts the meanings in the domains below it too
    const lexicalLabels = new Map(
      lexicalRows.map((row) => [asString(row.code), asString(row.label)]),
    );
    const lexicalMeanings = new Map<string, Set<string>>();
    lexicalRows.forEach((row) => {
      domainCodePath(asString(row.code))
        .filter((code) => lexicalLabels.has(code))
        .forEach((code) => {
          const meanings = lexicalMeanings.get(code) ?? new Set<string>();
          meanings.add(asString(row.meaning_id));
          lexicalMeanings.set(code, meanings);
        });
    });
    const lexical: LibraryDomainSummary[] = [...lexicalLabels]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([code, label]) => ({
        lexicon,
        kind: 'lexical',
        code,
        label,
        meaningCount: lexicalMeanings.get(code)?.size ?? 0,
        depth: code.length / DOMAIN_CODE_STEP - 1,
      }));

    // A contextual domain without a code is told apart by its label, unless a coded domain has
    // that label: SDBH sometimes writes a coded domain without its code
    const codesByLabel = new Map(
      contextualRows
        .filter((row) => asString(row.code) !== '')
        .map((row) => [asString(row.label), asString(row.code)]),
    );
    const contextualDomains = new Map<
      string,
      { code: string; label: string; meanings: Set<string> }
    >();
    contextualRows.forEach((row) => {
      const label = toContextualDomainLabel(asString(row.label));
      const code = asString(row.code) || codesByLabel.get(label) || '';
      const key = code === '' ? `label:${label}` : `code:${code}`;
      const domain = contextualDomains.get(key) ?? { code, label, meanings: new Set<string>() };
      domain.meanings.add(asString(row.lexical_meaning_id));
      contextualDomains.set(key, domain);
    });
    const collator = new Intl.Collator(this.#info.language);
    const contextual: LibraryDomainSummary[] = [...contextualDomains.values()]
      .sort((a, b) => collator.compare(a.label, b.label))
      .map(({ code, label, meanings }) => ({
        lexicon,
        kind: 'contextual',
        code,
        label,
        meaningCount: meanings.size,
        depth: 0,
      }));

    return [...lexical, ...contextual];
  }

  async getDomainMeanings({
    start = 0,
    count = DEFAULT_LIST_COUNT,
    filter,
    ...selectedDomain
  }: LibraryDomainMeaningsSelector): Promise<LibraryDomainMeanings> {
    // A meaning card names a contextual domain as SDBH writes it, ellipses and all
    const domain =
      selectedDomain.kind === 'contextual'
        ? { ...selectedDomain, label: toContextualDomainLabel(selectedDomain.label) }
        : selectedDomain;
    const { lexicon, kind, code, label } = domain;
    const hits = domainHitsQuery(domain);
    // Only the parameters the query uses: SQLite rejects any other
    const parameters = {
      $lexicon: lexicon,
      $key: filter ? toLemmaKey(filter) : '',
      $code: code,
      ...(kind === 'contextual' && { $label: label }),
    };
    // As in the alphabetical list: `substr` rather than LIKE, which would also fold ASCII case
    const meaningsInDomain = `FROM (${hits}) h
       JOIN meanings m ON m.lexicon = $lexicon AND m.meaning_id = h.meaning_id
       JOIN entries e ON e.lexicon = m.lexicon AND e.entry_id = m.entry_id
       WHERE substr(e.lemma_key, 1, length($key)) = $key`;
    const [totalRow] = await this.#select(
      `SELECT count(*) AS total ${meaningsInDomain}`,
      parameters,
    );
    const rows = await this.#select(
      `SELECT m.entry_id, e.lemma, m.meaning_id, m.letter, m.code, m.glosses
       ${meaningsInDomain}
       ORDER BY m.entry_id, m.form_id, m.seq
       LIMIT $count OFFSET $start`,
      {
        ...parameters,
        $count: Math.max(0, Math.min(count, MAX_LIST_COUNT)),
        $start: Math.max(0, start),
      },
    );
    const meanings: LibraryDomainMeaning[] = rows.map((row) => {
      const letter = asOptionalString(row.letter);
      const meaningCode = asOptionalString(row.code);
      return {
        lexicon,
        entryId: asString(row.entry_id),
        lemma: asString(row.lemma),
        lexicalMeaningId: asString(row.meaning_id),
        ...(letter && { letter }),
        ...(meaningCode && { code: meaningCode }),
        glosses: asStringList(row.glosses),
      };
    });
    return { total: asNumber(totalRow?.total), meanings, path: await this.#domainPath(domain) };
  }

  async getVerseEntries({
    book,
    chapter,
    verse,
  }: LibraryVerseSelector): Promise<LibraryEntrySummary[]> {
    // A contextual meaning's occurrence counts for its lexical meaning, whose glosses are shown
    const rows = await this.#select(
      `SELECT DISTINCT e.lexicon, e.entry_id, e.lemma, lm.seq, lm.glosses
       FROM occurrences o
       JOIN meanings m ON m.lexicon = o.lexicon AND m.meaning_id = o.meaning_id
       JOIN meanings lm ON lm.lexicon = m.lexicon
         AND lm.meaning_id = coalesce(m.lexical_meaning_id, m.meaning_id)
       JOIN entries e ON e.lexicon = lm.lexicon AND e.entry_id = lm.entry_id
       WHERE o.book = $book AND o.chapter = $chapter AND o.verse = $verse
       ORDER BY e.lexicon DESC, e.entry_id, lm.seq`,
      { $book: book, $chapter: chapter, $verse: verse },
    );
    const byLexicon = new Map<LibraryLexicon, Row[]>();
    rows.forEach((row) => {
      const lexicon = asString(row.lexicon);
      if (!isLexicon(lexicon)) return;
      byLexicon.set(lexicon, [...(byLexicon.get(lexicon) ?? []), row]);
    });
    return [...byLexicon].flatMap(([lexicon, lexiconRows]) => toSummaries(lexicon, lexiconRows));
  }

  async getWordTarget(occurrence: LibraryWordOccurrence): Promise<LibraryWordTarget | undefined> {
    if (occurrence.marbleWordId) {
      const [row] = await this.#select(
        `SELECT w.lexicon, m.entry_id, w.lexical_meaning_id, w.contextual_meaning_id
         FROM word_meanings w
         JOIN meanings m ON m.lexicon = w.lexicon AND m.meaning_id = w.lexical_meaning_id
         WHERE w.marble_word_id = $word`,
        { $word: occurrence.marbleWordId },
      );
      const lexicon = asString(row?.lexicon);
      if (row && isLexicon(lexicon))
        return toTarget(
          lexicon,
          asString(row.entry_id),
          asString(row.lexical_meaning_id),
          asOptionalString(row.contextual_meaning_id),
        );
    }

    const lexicon = lexiconForLanguage(occurrence.sourceLanguage);
    if (occurrence.senseId) {
      const [lexicalMeaningId, contextualMeaningId] = occurrence.senseId.split('/');
      const [row] = await this.#select(
        "SELECT entry_id FROM meanings WHERE lexicon = $lexicon AND meaning_id = $meaning AND kind = 'LEX'",
        { $lexicon: lexicon, $meaning: lexicalMeaningId },
      );
      if (row)
        return toTarget(lexicon, asString(row.entry_id), lexicalMeaningId, contextualMeaningId);
    }

    return this.getEntryByLemma({ lexicon, lemma: occurrence.lemma });
  }

  /**
   * The MARBLE word ids of a verse's words that carry an occurrence's meaning. When none carries a
   * contextual meaning, the words that carry its lexical meaning: the dictionary sometimes lists an
   * occurrence under a contextual meaning that its word index gives another one, or none.
   */
  async getOccurrenceWords(occurrence: LibraryOccurrenceSelector): Promise<string[]> {
    const { lexicon, meaningId, book, chapter, verse } = occurrence;
    const bookNum = Canon.bookIdToNumber(book);
    if (bookNum <= 0) return [];
    // MARBLE word ids start with the verse as BBBCCCVVV; ':' sorts just after every digit, so the
    // range covers that verse's words and lets SQLite use the key
    const verseKey = [bookNum, chapter, verse]
      .map((part) => String(part).padStart(3, '0'))
      .join('');
    const wordsWith = async (meaning: string) =>
      (
        await this.#select(
          `SELECT marble_word_id FROM word_meanings
           WHERE marble_word_id >= $from AND marble_word_id < $to AND lexicon = $lexicon
             AND (lexical_meaning_id = $meaning OR contextual_meaning_id = $meaning)
           ORDER BY marble_word_id`,
          { $from: verseKey, $to: `${verseKey}:`, $lexicon: lexicon, $meaning: meaning },
        )
      ).map((row) => asString(row.marble_word_id));

    const words = await wordsWith(meaningId);
    if (words.length > 0) return words;
    const [row] = await this.#select(
      'SELECT lexical_meaning_id FROM meanings WHERE lexicon = $lexicon AND meaning_id = $meaning',
      { $lexicon: lexicon, $meaning: meaningId },
    );
    const lexicalMeaningId = asOptionalString(row?.lexical_meaning_id);
    return lexicalMeaningId ? wordsWith(lexicalMeaningId) : [];
  }

  /** A lexical domain and the domains above it that the package names; any other domain alone */
  async #domainPath(domain: LibraryDomainKey): Promise<LibraryDomainKey[]> {
    const { lexicon, kind, code, label } = domain;
    if (kind !== 'lexical') return [{ lexicon, kind, code, label }];
    const codes = domainCodePath(code);
    const placeholders = codes.map((_, index) => `$code${index}`).join(', ');
    const rows = await this.#select(
      `SELECT DISTINCT d.code, d.label FROM meaning_domains d
       JOIN meanings m ON m.lexicon = d.lexicon AND m.meaning_id = d.meaning_id
       WHERE d.lexicon = $lexicon AND d.kind = 'semantic' AND m.kind = 'LEX'
         AND d.code IN (${placeholders})
       ORDER BY length(d.code)`,
      {
        $lexicon: lexicon,
        ...Object.fromEntries(codes.map((pathCode, index) => [`$code${index}`, pathCode])),
      },
    );
    return rows.map((row) => ({
      lexicon,
      kind,
      code: asString(row.code),
      label: asString(row.label),
    }));
  }

  async #select(query: string, parameters: Record<string, string | number>): Promise<Row[]> {
    if (!this.#nonce) return [];
    return papi.database.select(this.#nonce, query, parameters);
  }
}
