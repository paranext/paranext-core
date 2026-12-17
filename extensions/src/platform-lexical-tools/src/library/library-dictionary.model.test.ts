import { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const databases = new Map<string, DatabaseSync>();

// Runs the model's queries against a real in-memory SQLite database
vi.mock('@papi/backend', () => ({
  default: {
    database: {
      openDatabase: vi.fn(async (fileUri: string) => {
        if (!databases.has(fileUri)) throw new Error(`No such file: ${fileUri}`);
        return fileUri;
      }),
      closeDatabase: vi.fn(async () => {}),
      select: vi.fn(
        async (databaseNonce: string, sql: string, parameters: Record<string, unknown> = {}) => {
          const database = databases.get(databaseNonce);
          if (!database) throw new Error(`No test database ${databaseNonce}`);
          // The model binds only strings and numbers
          // eslint-disable-next-line no-type-assertion/no-type-assertion
          return database.prepare(sql).all(parameters as Record<string, SQLInputValue>);
        },
      ),
    },
  },
  logger: { warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

// vi.mock declarations above are hoisted, so the imports below must come after to ensure the
// mock is applied to the module under test.
/* eslint-disable import/first */
import { LibraryDictionary } from './library-dictionary.model';
/* eslint-enable import/first */

const PACKAGE_URI = 'papi-extension://platformLexicalTools/assets/test.dictionary.sqlite';

/** The Dictionary package's schema (format version 1), as the Alignment tool's exporter writes it */
const SCHEMA = `
CREATE TABLE package_info (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE entries (lexicon TEXT, entry_id TEXT, lemma TEXT, lemma_key TEXT, strongs TEXT,
  alternative_lemmas TEXT, authors TEXT, PRIMARY KEY (lexicon, entry_id));
CREATE TABLE entry_notes (lexicon TEXT, entry_id TEXT, caller TEXT, text TEXT);
CREATE TABLE forms (lexicon TEXT, form_id INTEGER, entry_id TEXT, seq INTEGER, parts_of_speech TEXT,
  related_lemmas TEXT, related_names TEXT);
CREATE TABLE meanings (lexicon TEXT, meaning_id TEXT, entry_id TEXT, form_id INTEGER,
  lexical_meaning_id TEXT, kind TEXT, seq INTEGER, letter TEXT, code TEXT, indent INTEGER,
  definition TEXT, long_definition TEXT, glosses TEXT, comment TEXT, forms TEXT, valency TEXT,
  collocations TEXT, synonyms TEXT, antonyms TEXT, occurrence_count INTEGER, is_fallback INTEGER);
CREATE TABLE meaning_domains (lexicon TEXT, meaning_id TEXT, seq INTEGER, kind TEXT, code TEXT,
  label TEXT, parent_label TEXT);
CREATE TABLE occurrences (lexicon TEXT, meaning_id TEXT, book TEXT, book_num INTEGER,
  chapter INTEGER, verse INTEGER, note_caller TEXT);
CREATE TABLE word_meanings (marble_word_id TEXT PRIMARY KEY, lexicon TEXT, lexical_meaning_id TEXT,
  contextual_meaning_id TEXT);
`;

// Made-up entries in the package's shape: a Hebrew word with two lexical meanings, one of them with
// a contextual meaning, and a Greek word whose id is the same number as the Hebrew one
const ROWS = `
INSERT INTO package_info VALUES ('format','slt-dictionary'),('format_version','1'),('language','en'),
  ('lexicons','SDBH,SDBG');
INSERT INTO entries VALUES
  ('SDBH','000001000000000','אָב','אב','["H0001"]',NULL,'["An Author"]'),
  ('SDBH','000002000000000','בַּיִת','בית','[]','["בָּתִּים"]',NULL),
  ('SDBG','000001000000000','λόγος','λογος','[]',NULL,NULL);
INSERT INTO entry_notes VALUES ('SDBH','000001000000000','1','A note on {S:00100200300004}');
INSERT INTO forms VALUES ('SDBH',1,'000001000000000',0,'["noun m"]','["אָבִי"]',
  '["אֲבִיאֵל"]'),
  ('SDBH',2,'000002000000000',0,'["noun m"]',NULL,NULL),
  ('SDBG',1,'000001000000000',0,'["noun"]',NULL,NULL);
INSERT INTO meanings VALUES
  ('SDBH','000001001001000','000001000000000',1,NULL,'LEX',0,'a','',0,'= male parent',NULL,
    '["father"]',NULL,NULL,NULL,NULL,NULL,'["אֵם"]',3,0),
  ('SDBH','000001001001001','000001000000000',1,'000001001001000','CON',1,NULL,NULL,NULL,NULL,NULL,
    '["(human) father"]',NULL,NULL,NULL,NULL,NULL,NULL,2,0),
  ('SDBH','000001001002000','000001000000000',1,NULL,'LEX',2,'b','',1,'= ancestor',NULL,
    '["ancestor","forefather"]',NULL,NULL,NULL,NULL,NULL,NULL,1,0),
  ('SDBH','000002001001000','000002000000000',2,NULL,'LEX',0,'a','',0,'= house',NULL,
    '["house"]',NULL,NULL,NULL,NULL,NULL,NULL,1,0),
  ('SDBG','000001001001000','000001000000000',1,NULL,'LEX',0,'a','33.98',0,'a word',NULL,
    '["word"]',NULL,NULL,NULL,NULL,NULL,NULL,1,0);
INSERT INTO meaning_domains VALUES
  ('SDBH','000001001001000',0,'semantic','002001','Family','People'),
  ('SDBH','000001001001000',0,'core','097','Kinship',NULL);
INSERT INTO occurrences VALUES
  ('SDBH','000001001001000','GEN',1,2,24,'1'),('SDBH','000001001001000','EXO',2,20,12,NULL),
  ('SDBH','000001001001001','GEN',1,2,24,NULL),('SDBH','000001001002000','GEN',1,2,24,NULL),
  ('SDBH','000002001001000','GEN',1,2,24,NULL),('SDBG','000001001001000','JHN',43,1,1,NULL);
INSERT INTO word_meanings VALUES
  ('00100202400010','SDBH','000001001001000','000001001001001'),
  ('04300100100006','SDBG','000001001001000',NULL),
  ('00202001200004','SDBH','000001001001000',NULL);
`;

describe('LibraryDictionary', () => {
  let dictionary: LibraryDictionary;

  beforeEach(async () => {
    const database = new DatabaseSync(':memory:');
    database.exec(SCHEMA);
    database.exec(ROWS);
    databases.set(PACKAGE_URI, database);
    dictionary = new LibraryDictionary();
    await dictionary.open(PACKAGE_URI);
  });

  afterEach(async () => {
    await dictionary.dispose();
    databases.clear();
  });

  it('reports what the package offers', async () => {
    expect(await dictionary.getPackageInfo()).toEqual({
      isAvailable: true,
      language: 'en',
      lexicons: ['SDBH', 'SDBG'],
    });
  });

  it('reports no package when none is installed', async () => {
    const missing = new LibraryDictionary();
    await missing.open('papi-extension://platformLexicalTools/assets/missing.sqlite');
    expect(await missing.getPackageInfo()).toEqual({ isAvailable: false, lexicons: [] });
    expect(await missing.getEntry({ lexicon: 'SDBH', entryId: '000001000000000' })).toBeUndefined();
  });

  it('refuses a file that is not a Dictionary package', async () => {
    const other = new DatabaseSync(':memory:');
    other.exec(
      "CREATE TABLE package_info (key TEXT, value TEXT); INSERT INTO package_info VALUES ('format','slt-alignment'),('format_version','1');",
    );
    databases.set('other', other);
    const notADictionary = new LibraryDictionary();
    await notADictionary.open('other');
    expect((await notADictionary.getPackageInfo()).isAvailable).toBe(false);
  });

  it('reads a package built before forms had related names', async () => {
    databases.get(PACKAGE_URI)?.exec('ALTER TABLE forms DROP COLUMN related_names');
    const entry = await dictionary.getEntry({ lexicon: 'SDBH', entryId: '000001000000000' });
    expect(entry?.forms[0]).toMatchObject({ relatedLemmas: ['אָבִי'], relatedNames: [] });
  });

  it('reads the code of the domain an event domain applies to, where the package has it', async () => {
    // The fixture's schema predates `parent_code`, so the entry above reads without it
    databases.get(PACKAGE_URI)?.exec(`
      ALTER TABLE meaning_domains ADD COLUMN parent_code TEXT;
      UPDATE meaning_domains SET parent_code = '001001' WHERE label = 'Family';
    `);
    const entry = await dictionary.getEntry({ lexicon: 'SDBH', entryId: '000001000000000' });
    expect(entry?.forms[0].meanings[0].domains).toEqual([
      { code: '002001', label: 'Family', parentLabel: 'People', parentCode: '001001' },
    ]);
  });

  it('reads a whole entry with its contextual meanings under their lexical meaning', async () => {
    const entry = await dictionary.getEntry({ lexicon: 'SDBH', entryId: '000001000000000' });
    expect(entry).toMatchObject({
      lexicon: 'SDBH',
      entryId: '000001000000000',
      lemma: 'אָב',
      strongs: ['H0001'],
      authors: ['An Author'],
      notes: [{ caller: '1', text: 'A note on {S:00100200300004}' }],
    });
    expect(entry?.forms).toHaveLength(1);
    expect(entry?.forms[0]).toMatchObject({
      partsOfSpeech: ['noun m'],
      relatedLemmas: ['אָבִי'],
      relatedNames: ['אֲבִיאֵל'],
    });
    const [first, second] = entry?.forms[0].meanings ?? [];
    expect(first).toMatchObject({
      id: '000001001001000',
      kind: 'LEX',
      letter: 'a',
      glosses: ['father'],
      antonyms: ['אֵם'],
      domains: [{ code: '002001', label: 'Family', parentLabel: 'People' }],
      coreDomains: [{ code: '097', label: 'Kinship' }],
      occurrenceCount: 3,
      occurrences: [
        { book: 'GEN', chapter: 2, verse: 24, noteCaller: '1' },
        { book: 'EXO', chapter: 20, verse: 12 },
      ],
    });
    expect(first.contextualMeanings.map((meaning) => [meaning.id, meaning.kind])).toEqual([
      ['000001001001001', 'CON'],
    ]);
    expect(second).toMatchObject({ id: '000001001002000', letter: 'b', indent: 1 });
    expect(second.contextualMeanings).toEqual([]);
  });

  it('keeps the two lexicons apart although their ids are the same numbers', async () => {
    const entry = await dictionary.getEntry({ lexicon: 'SDBG', entryId: '000001000000000' });
    expect(entry?.lemma).toBe('λόγος');
    expect(entry?.forms[0].meanings.map((meaning) => meaning.code)).toEqual(['33.98']);
  });

  it('finds an entry by its lemma, exactly or without vowel points', async () => {
    expect(await dictionary.getEntryByLemma({ lexicon: 'SDBH', lemma: 'בַּיִת' })).toEqual({
      lexicon: 'SDBH',
      entryId: '000002000000000',
    });
    expect(await dictionary.getEntryByLemma({ lexicon: 'SDBH', lemma: 'בית' })).toEqual({
      lexicon: 'SDBH',
      entryId: '000002000000000',
    });
    expect(await dictionary.getEntryByLemma({ lexicon: 'SDBG', lemma: 'בַּיִת' })).toBeUndefined();
  });

  it('lists a lexicon alphabetically, filtered on the lemma without vowel points', async () => {
    expect(await dictionary.getEntryList({ lexicon: 'SDBH' })).toEqual({
      total: 2,
      entries: [
        {
          lexicon: 'SDBH',
          entryId: '000001000000000',
          lemma: 'אָב',
          glosses: ['father', 'ancestor', 'forefather'],
        },
        { lexicon: 'SDBH', entryId: '000002000000000', lemma: 'בַּיִת', glosses: ['house'] },
      ],
    });
    const filtered = await dictionary.getEntryList({ lexicon: 'SDBH', filter: 'בַּ' });
    expect(filtered.entries.map((entry) => entry.lemma)).toEqual(['בַּיִת']);
    const page = await dictionary.getEntryList({ lexicon: 'SDBH', start: 1, count: 1 });
    expect(page).toMatchObject({ total: 2, entries: [{ lemma: 'בַּיִת' }] });
  });

  it("lists a verse's entries with the glosses of the meanings that occur there", async () => {
    expect(await dictionary.getVerseEntries({ book: 'GEN', chapter: 2, verse: 24 })).toEqual([
      {
        lexicon: 'SDBH',
        entryId: '000001000000000',
        lemma: 'אָב',
        glosses: ['father', 'ancestor', 'forefather'],
      },
      { lexicon: 'SDBH', entryId: '000002000000000', lemma: 'בַּיִת', glosses: ['house'] },
    ]);
    expect(await dictionary.getVerseEntries({ book: 'EXO', chapter: 20, verse: 12 })).toEqual([
      { lexicon: 'SDBH', entryId: '000001000000000', lemma: 'אָב', glosses: ['father'] },
    ]);
    expect(await dictionary.getVerseEntries({ book: 'GEN', chapter: 1, verse: 1 })).toEqual([]);
  });

  describe('getOccurrenceWords', () => {
    const IN_GENESIS_2_24 = { lexicon: 'SDBH' as const, book: 'GEN', chapter: 2, verse: 24 };

    it('finds the words of the verse that carry the meaning, lexical or contextual', async () => {
      expect(
        await dictionary.getOccurrenceWords({ ...IN_GENESIS_2_24, meaningId: '000001001001001' }),
      ).toEqual(['00100202400010']);
      expect(
        await dictionary.getOccurrenceWords({ ...IN_GENESIS_2_24, meaningId: '000001001001000' }),
      ).toEqual(['00100202400010']);
      expect(
        await dictionary.getOccurrenceWords({
          lexicon: 'SDBG',
          meaningId: '000001001001000',
          book: 'JHN',
          chapter: 1,
          verse: 1,
        }),
      ).toEqual(['04300100100006']);
    });

    it('falls back to the lexical meaning when no word of the verse has the contextual one', async () => {
      expect(
        await dictionary.getOccurrenceWords({
          lexicon: 'SDBH',
          meaningId: '000001001001001',
          book: 'EXO',
          chapter: 20,
          verse: 12,
        }),
      ).toEqual(['00202001200004']);
    });

    it('finds nothing when no word of the verse carries the meaning', async () => {
      expect(
        await dictionary.getOccurrenceWords({ ...IN_GENESIS_2_24, meaningId: '000001001002000' }),
      ).toEqual([]);
    });
  });

  describe('getWordTarget', () => {
    const word = { lemma: 'אָב', sourceLanguage: 'hbo', book: 'GEN', chapter: 2, verse: '24' };

    it('follows the MARBLE word id to the meanings the dictionary gives that word', async () => {
      expect(await dictionary.getWordTarget({ ...word, marbleWordId: '00100202400010' })).toEqual({
        lexicon: 'SDBH',
        entryId: '000001000000000',
        lexicalMeaningId: '000001001001000',
        contextualMeaningId: '000001001001001',
      });
      expect(
        await dictionary.getWordTarget({
          lemma: 'λόγος',
          sourceLanguage: 'grc',
          book: 'JHN',
          chapter: 1,
          verse: '1',
          marbleWordId: '04300100100006',
        }),
      ).toEqual({
        lexicon: 'SDBG',
        entryId: '000001000000000',
        lexicalMeaningId: '000001001001000',
      });
    });

    it('uses the sense id when the word has no MARBLE word id the dictionary knows', async () => {
      expect(await dictionary.getWordTarget({ ...word, senseId: '000001001002000' })).toEqual({
        lexicon: 'SDBH',
        entryId: '000001000000000',
        lexicalMeaningId: '000001001002000',
      });
      expect(
        await dictionary.getWordTarget({
          ...word,
          marbleWordId: '99999999999999',
          senseId: '000001001001000/000001001001001',
        }),
      ).toEqual({
        lexicon: 'SDBH',
        entryId: '000001000000000',
        lexicalMeaningId: '000001001001000',
        contextualMeaningId: '000001001001001',
      });
    });

    it('looks a Greek sense id up in SDBG, not in SDBH', async () => {
      expect(
        await dictionary.getWordTarget({
          lemma: 'λόγος',
          sourceLanguage: 'grc',
          book: 'JHN',
          chapter: 1,
          verse: '1',
          senseId: '000001001001000',
        }),
      ).toEqual({
        lexicon: 'SDBG',
        entryId: '000001000000000',
        lexicalMeaningId: '000001001001000',
      });
    });

    it('falls back to the lemma, then to no entry', async () => {
      expect(await dictionary.getWordTarget({ ...word, lemma: 'בַּיִת' })).toEqual({
        lexicon: 'SDBH',
        entryId: '000002000000000',
      });
      expect(await dictionary.getWordTarget({ ...word, lemma: 'הַ' })).toBeUndefined();
    });
  });

  describe('domains', () => {
    // More meanings and domains: father (a) has the lexical domain Family and the core domain
    // Kinship, and its contextual meaning the contextual domains Kinship and "Human … Human";
    // ancestor (b) is in Kin, under Family, and has a contextual meaning in Kinship; house is in
    // Objects, with the core domain Household. No meaning uses 002, the domain above Family.
    // Father's and ancestor's contextual meanings are both in Human, written with an ellipsis
    // before it in one and after it in the other. Father's contextual meaning is also in
    // "Household …", which SDBH writes without the code of the contextual domain Household.
    beforeEach(() => {
      databases.get(PACKAGE_URI)?.exec(`
        INSERT INTO meanings VALUES
          ('SDBH','000001001002001','000001000000000',1,'000001001002000','CON',3,NULL,NULL,NULL,
            NULL,NULL,'["(tribal) ancestor"]',NULL,NULL,NULL,NULL,NULL,NULL,1,0);
        INSERT INTO meaning_domains VALUES
          ('SDBH','000001001001001',0,'semantic','097','Kinship',NULL),
          ('SDBH','000001001001001',1,'semantic','','Human … Human',NULL),
          ('SDBH','000001001002000',0,'semantic','002001003','Kin',NULL),
          ('SDBH','000001001001001',2,'semantic','','… Human',NULL),
          ('SDBH','000001001001001',3,'semantic','','Household …',NULL),
          ('SDBH','000001001002001',0,'semantic','097','Kinship',NULL),
          ('SDBH','000001001002001',1,'semantic','','Human …',NULL),
          ('SDBH','000002001001000',0,'semantic','001','Objects',NULL),
          ('SDBH','000002001001000',0,'core','083','Household',NULL),
          ('SDBG','000001001001000',0,'semantic','033','Communication',NULL);
      `);
    });

    it("lists a lexicon's lexical domains in code order, then its contextual domains by label", async () => {
      expect(await dictionary.getDomains({ lexicon: 'SDBH' })).toEqual([
        {
          lexicon: 'SDBH',
          kind: 'lexical',
          code: '001',
          label: 'Objects',
          meaningCount: 1,
          depth: 0,
        },
        {
          lexicon: 'SDBH',
          kind: 'lexical',
          code: '002001',
          label: 'Family',
          meaningCount: 2,
          depth: 1,
        },
        {
          lexicon: 'SDBH',
          kind: 'lexical',
          code: '002001003',
          label: 'Kin',
          meaningCount: 1,
          depth: 2,
        },
        {
          lexicon: 'SDBH',
          kind: 'contextual',
          code: '083',
          label: 'Household',
          meaningCount: 2,
          depth: 0,
        },
        {
          lexicon: 'SDBH',
          kind: 'contextual',
          code: '',
          label: 'Human',
          meaningCount: 2,
          depth: 0,
        },
        {
          lexicon: 'SDBH',
          kind: 'contextual',
          code: '',
          label: 'Human … Human',
          meaningCount: 1,
          depth: 0,
        },
        {
          lexicon: 'SDBH',
          kind: 'contextual',
          code: '097',
          label: 'Kinship',
          meaningCount: 2,
          depth: 0,
        },
      ]);
      expect(await dictionary.getDomains({ lexicon: 'SDBG' })).toEqual([
        {
          lexicon: 'SDBG',
          kind: 'lexical',
          code: '033',
          label: 'Communication',
          meaningCount: 1,
          depth: 0,
        },
      ]);
    });

    it('lists the lexical meanings in a lexical domain and the domains below it, with its path', async () => {
      const family = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'lexical',
        code: '002001',
        label: 'Family',
      });
      expect(family.total).toBe(2);
      expect(family.meanings).toEqual([
        {
          lexicon: 'SDBH',
          entryId: '000001000000000',
          lemma: 'אָב',
          lexicalMeaningId: '000001001001000',
          letter: 'a',
          glosses: ['father'],
        },
        {
          lexicon: 'SDBH',
          entryId: '000001000000000',
          lemma: 'אָב',
          lexicalMeaningId: '000001001002000',
          letter: 'b',
          glosses: ['ancestor', 'forefather'],
        },
      ]);

      // A filter keeps the entries whose lemma starts with it, however it is pointed
      const filtered = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'lexical',
        code: '002001',
        label: 'Family',
        filter: 'אב',
      });
      expect(filtered.total).toBe(2);
      const none = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'lexical',
        code: '002001',
        label: 'Family',
        filter: 'בי',
      });
      expect(none.total).toBe(0);
      expect(none.meanings).toEqual([]);

      const kin = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'lexical',
        code: '002001003',
        label: 'Kin',
      });
      expect(kin.meanings.map((meaning) => meaning.lexicalMeaningId)).toEqual(['000001001002000']);
      // 002 has no name in the package, so the path skips it
      expect(kin.path).toEqual([
        { lexicon: 'SDBH', kind: 'lexical', code: '002001', label: 'Family' },
        { lexicon: 'SDBH', kind: 'lexical', code: '002001003', label: 'Kin' },
      ]);
    });

    it('finds a contextual domain on a lexical meaning as a core domain or on its contextual meanings, each meaning once', async () => {
      const kinship = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'contextual',
        code: '097',
        label: 'Kinship',
      });
      expect(kinship.total).toBe(2);
      expect(kinship.meanings.map((meaning) => meaning.lexicalMeaningId)).toEqual([
        '000001001001000',
        '000001001002000',
      ]);
      expect(kinship.path).toEqual([
        { lexicon: 'SDBH', kind: 'contextual', code: '097', label: 'Kinship' },
      ]);

      const household = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'contextual',
        code: '083',
        label: 'Household',
      });
      expect(household.meanings.map((meaning) => meaning.lexicalMeaningId)).toEqual([
        '000001001001000',
        '000002001001000',
      ]);
    });

    it('finds a contextual domain without a code by its label', async () => {
      const humanHuman = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'contextual',
        code: '',
        label: 'Human … Human',
      });
      expect(humanHuman.meanings.map((meaning) => meaning.lexicalMeaningId)).toEqual([
        '000001001001000',
      ]);
    });

    it('finds a contextual domain without a code whatever ellipsis comes before or after it', async () => {
      const expected = ['000001001001000', '000001001002000'];
      const human = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'contextual',
        code: '',
        label: 'Human',
      });
      expect(human.meanings.map((meaning) => meaning.lexicalMeaningId)).toEqual(expected);
      // As a meaning card names it
      const humanFromCard = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'contextual',
        code: '',
        label: 'Human …',
      });
      expect(humanFromCard.meanings.map((meaning) => meaning.lexicalMeaningId)).toEqual(expected);
    });

    it('finds a contextual domain written without its code as the coded domain of the same name', async () => {
      // As a meaning card names it
      const household = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'contextual',
        code: '',
        label: 'Household …',
      });
      expect(household.meanings.map((meaning) => meaning.lexicalMeaningId)).toEqual([
        '000001001001000',
        '000002001001000',
      ]);
    });

    it('pages the meanings and keeps the Louw–Nida number of an SDBG meaning', async () => {
      const page = await dictionary.getDomainMeanings({
        lexicon: 'SDBH',
        kind: 'lexical',
        code: '002001',
        label: 'Family',
        start: 1,
        count: 1,
      });
      expect(page.total).toBe(2);
      expect(page.meanings.map((meaning) => meaning.lexicalMeaningId)).toEqual(['000001001002000']);

      const communication = await dictionary.getDomainMeanings({
        lexicon: 'SDBG',
        kind: 'lexical',
        code: '033',
        label: 'Communication',
      });
      expect(communication.meanings).toEqual([
        {
          lexicon: 'SDBG',
          entryId: '000001000000000',
          lemma: 'λόγος',
          lexicalMeaningId: '000001001001000',
          letter: 'a',
          code: '33.98',
          glosses: ['word'],
        },
      ]);
    });
  });
});
