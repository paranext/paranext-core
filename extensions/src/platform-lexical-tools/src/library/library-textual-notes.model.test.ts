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
import { LibraryTextualNotes, pickLanguage } from './library-textual-notes.model';
/* eslint-enable import/first */

const PACKAGE_URI =
  'papi-extension://platformLexicalTools/assets/textual-notes-package/MARBLE.hottp.sqlite';

/** The Textual notes package's schema (format version 1), as the Alignment tool's exporter writes it */
const SCHEMA = `
CREATE TABLE package_info (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE notes (note_id TEXT PRIMARY KEY, seq INTEGER NOT NULL, book_num INTEGER NOT NULL,
  chapter INTEGER NOT NULL, verse INTEGER NOT NULL, last_chapter INTEGER NOT NULL,
  last_verse INTEGER NOT NULL, rating TEXT, preferred_source TEXT);
CREATE TABLE note_texts (note_id TEXT NOT NULL, language TEXT NOT NULL, remark TEXT,
  suggestion TEXT, PRIMARY KEY (note_id, language));
CREATE TABLE readings (note_id TEXT NOT NULL, seq INTEGER NOT NULL, source TEXT NOT NULL,
  rating TEXT, factors TEXT NOT NULL, PRIMARY KEY (note_id, seq));
CREATE TABLE reading_texts (note_id TEXT NOT NULL, reading_seq INTEGER NOT NULL,
  language TEXT NOT NULL, literal TEXT NOT NULL, PRIMARY KEY (note_id, reading_seq, language));
CREATE TABLE reading_versions (note_id TEXT NOT NULL, reading_seq INTEGER NOT NULL,
  seq INTEGER NOT NULL, version TEXT NOT NULL, rendering TEXT NOT NULL,
  PRIMARY KEY (note_id, reading_seq, seq));
CREATE TABLE note_words (marble_word_id TEXT NOT NULL, note_id TEXT NOT NULL,
  book_num INTEGER NOT NULL, chapter INTEGER NOT NULL, verse INTEGER NOT NULL,
  PRIMARY KEY (marble_word_id, note_id));
CREATE TABLE guide (language TEXT NOT NULL, document TEXT NOT NULL, seq INTEGER NOT NULL,
  kind TEXT NOT NULL, key TEXT, text TEXT NOT NULL, PRIMARY KEY (language, document, seq));
`;

// Made-up notes in the package's shape, on Genesis (book 1). Note 00002 is on the word 2:20 #4,
// 00003 on two other words of 2:20, 00004 on 2:5 and 2:6, 00001 on 1:1 and 00005, which rates
// no reading and has no French, on 3:17. Note seq gives the text order: 00001, 00004, 00002, 00003,
// 00005.
const ROWS = `
INSERT INTO package_info VALUES ('format','slt-textual-notes'),('format_version','1'),
  ('languages','en,fr');
INSERT INTO notes VALUES
  ('00001',0,1,1,1,1,1,'A','בְּרֵאשִׁית'),
  ('00004',1,1,2,5,2,6,'B','שִׂיחַ'),
  ('00002',2,1,2,20,2,20,'A','וּלְאָדָם'),
  ('00003',3,1,2,20,2,20,'C','מָצָא'),
  ('00005',4,1,3,17,3,17,NULL,NULL);
INSERT INTO note_texts VALUES
  ('00001','en','Three ways of translating','See Remark'),
  ('00001','fr','Trois traductions','Voir Remarque'),
  ('00002','en','The vocalisation <heb>וּלְאָדָם</heb> is intentional.','but for Adam'),
  ('00002','fr','La vocalisation <heb>וּלְאָדָם</heb> est voulue.','mais pour Adam'),
  ('00003','en',NULL,'he did not find'),
  ('00003','fr',NULL,'il ne trouva pas'),
  ('00004','en','','shrub'),
  ('00004','fr','','arbuste'),
  ('00005','en','English only','See Remark');
INSERT INTO readings VALUES
  ('00002',0,'וּלְאָדָם','A','[]'),
  ('00002',1,'[וְלָאָדָם]',NULL,'["8","7(?)"]'),
  ('00003',0,'מָצָא','C','not json');
INSERT INTO reading_texts VALUES
  ('00002',0,'en','and for Adam'),
  ('00002',0,'fr','et pour Adam'),
  ('00002',1,'en','and for the man');
INSERT INTO reading_versions VALUES
  ('00002',1,1,'NEB','but for the man himself'),
  ('00002',1,0,'RSV','but for the man'),
  ('00002',0,0,'BJ','pour Adam');
INSERT INTO note_words VALUES
  ('00100100100002','00001',1,1,1),
  ('00100200500010','00004',1,2,5),
  ('00100200600004','00004',1,2,6),
  ('00100202000004','00002',1,2,20),
  ('00100202000012','00003',1,2,20),
  ('00100202000014','00003',1,2,20),
  ('00100301700000','00005',1,3,17);
INSERT INTO guide VALUES
  ('en','factors',1,'heading3','1','1. Narrow basis = Factor 1.'),
  ('en','factors',0,'heading1',NULL,'FACTORS'),
  ('en','ratings',0,'item','A','<b>A</b> - very high probability'),
  ('fr','ratings',0,'item','A','<b>A</b> - très haute probabilité'),
  ('fr','factors',0,'heading3','1','1. Base étroite = Facteur 1.');
`;

function installPackage(rows = ROWS): void {
  const database = new DatabaseSync(':memory:');
  database.exec(SCHEMA);
  database.exec(rows);
  databases.set(PACKAGE_URI, database);
}

async function openNotes(): Promise<LibraryTextualNotes> {
  const notes = new LibraryTextualNotes();
  await notes.open(PACKAGE_URI);
  return notes;
}

const ids = (summaries: { noteId: string }[]) => summaries.map((summary) => summary.noteId);

describe('LibraryTextualNotes', () => {
  beforeEach(() => installPackage());
  afterEach(() => databases.clear());

  it('reports no package, and reads nothing, when there is none', async () => {
    databases.clear();
    const notes = await openNotes();
    expect(await notes.getInfo()).toEqual({ isAvailable: false, noteCount: 0 });
    expect(await notes.getGroups({ book: 'GEN', chapter: 2, verse: 20 })).toEqual({
      word: [],
      verse: [],
      chapter: [],
      book: [],
    });
    expect(await notes.getNote({ noteId: '00002' })).toBeUndefined();
    expect(await notes.getGuide({})).toBeUndefined();
  });

  it('refuses a package of another format', async () => {
    installPackage(ROWS.replace("'slt-textual-notes'", "'slt-image-set'"));
    const notes = await openNotes();
    expect((await notes.getInfo()).isAvailable).toBe(false);
  });

  it('counts the notes', async () => {
    const notes = await openNotes();
    expect(await notes.getInfo()).toEqual({ isAvailable: true, noteCount: 5 });
  });

  it('lists each note once, in the narrowest group, in text order', async () => {
    const notes = await openNotes();
    const groups = await notes.getGroups({
      book: 'GEN',
      chapter: 2,
      verse: 20,
      marbleWordId: '00100202000004',
    });
    expect(ids(groups.word)).toEqual(['00002']);
    expect(ids(groups.verse)).toEqual(['00003']);
    expect(ids(groups.chapter)).toEqual(['00004']);
    expect(ids(groups.book)).toEqual(['00001', '00005']);
  });

  it('has no "This word" group without a clicked word', async () => {
    const notes = await openNotes();
    const groups = await notes.getGroups({ book: 'GEN', chapter: 2, verse: 20 });
    expect(groups.word).toEqual([]);
    expect(ids(groups.verse)).toEqual(['00002', '00003']);
  });

  it('finds a note spanning two verses under each of them', async () => {
    const notes = await openNotes();
    expect(ids((await notes.getGroups({ book: 'GEN', chapter: 2, verse: 6 })).verse)).toEqual([
      '00004',
    ]);
  });

  it('lists nothing for a book without notes', async () => {
    const notes = await openNotes();
    const groups = await notes.getGroups({ book: 'MAT', chapter: 1, verse: 1 });
    expect([...groups.word, ...groups.verse, ...groups.chapter, ...groups.book]).toEqual([]);
  });

  it('summarises a note in the interface language, else in English', async () => {
    const notes = await openNotes();
    const groups = await notes.getGroups({
      book: 'GEN',
      chapter: 3,
      verse: 17,
      languages: ['fr-CA'],
    });
    expect(groups.verse).toEqual([
      {
        noteId: '00005',
        book: 'GEN',
        chapter: 3,
        verse: 17,
        lastChapter: 3,
        lastVerse: 17,
        suggestion: 'See Remark',
        language: 'en',
      },
    ]);
    expect(groups.book[0]).toEqual({
      noteId: '00001',
      book: 'GEN',
      chapter: 1,
      verse: 1,
      lastChapter: 1,
      lastVerse: 1,
      rating: 'A',
      preferredSource: 'בְּרֵאשִׁית',
      suggestion: 'Voir Remarque',
      language: 'fr',
    });
  });

  it('reads a note in full, with literal translations in its language and English fallback', async () => {
    const notes = await openNotes();
    const note = await notes.getNote({ noteId: '00002', languages: ['fr'] });
    expect(note).toEqual({
      noteId: '00002',
      book: 'GEN',
      chapter: 2,
      verse: 20,
      lastChapter: 2,
      lastVerse: 20,
      rating: 'A',
      preferredSource: 'וּלְאָדָם',
      suggestion: 'mais pour Adam',
      language: 'fr',
      remark: 'La vocalisation <heb>וּלְאָדָם</heb> est voulue.',
      readings: [
        {
          source: 'וּלְאָדָם',
          rating: 'A',
          factors: [],
          literal: 'et pour Adam',
          versions: [{ version: 'BJ', rendering: 'pour Adam' }],
        },
        {
          source: '[וְלָאָדָם]',
          factors: ['8', '7(?)'],
          literal: 'and for the man',
          versions: [
            { version: 'RSV', rendering: 'but for the man' },
            { version: 'NEB', rendering: 'but for the man himself' },
          ],
        },
      ],
      marbleWordIds: ['00100202000004'],
    });
  });

  it('leaves out an empty remark and unreadable factors', async () => {
    const notes = await openNotes();
    const note = await notes.getNote({ noteId: '00003' });
    expect(note?.remark).toBeUndefined();
    expect(note?.readings[0].factors).toEqual([]);
    expect(note?.marbleWordIds).toEqual(['00100202000012', '00100202000014']);
  });

  it('finds the words a note is about, and none for an unknown note', async () => {
    const notes = await openNotes();
    expect(await notes.getNoteWords('00004')).toEqual(['00100200500010', '00100200600004']);
    expect(await notes.getNoteWords('09999')).toEqual([]);
  });

  it('reads the guide in the interface language, in order, with its keys', async () => {
    const notes = await openNotes();
    expect(await notes.getGuide({ languages: ['en'] })).toEqual({
      language: 'en',
      ratings: [{ kind: 'item', key: 'A', text: '<b>A</b> - very high probability' }],
      factors: [
        { kind: 'heading1', text: 'FACTORS' },
        { kind: 'heading3', key: '1', text: '1. Narrow basis = Factor 1.' },
      ],
    });
    expect((await notes.getGuide({ languages: ['fr'] }))?.factors[0].text).toBe(
      '1. Base étroite = Facteur 1.',
    );
  });
});

describe('pickLanguage', () => {
  const available = new Set(['en', 'fr']);

  it('takes the first interface language the package has, ignoring the region', () => {
    expect(pickLanguage(available, ['de', 'fr-CH', 'en'])).toBe('fr');
  });

  it('falls back to English', () => {
    expect(pickLanguage(available, ['zh-Hans'])).toBe('en');
    expect(pickLanguage(available, undefined)).toBe('en');
  });
});
