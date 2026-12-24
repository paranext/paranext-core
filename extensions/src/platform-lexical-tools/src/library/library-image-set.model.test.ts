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
import { LibraryImageSet } from './library-image-set.model';
/* eslint-enable import/first */

const PACKAGE_URI = 'papi-extension://platformLexicalTools/assets/image-set/MARBLE.images.sqlite';
const IMAGES = 'papi-extension://platformLexicalTools/assets/image-set/images';

/** The Image set package's schema (format version 1), as marble-image-metadata's exporter writes it */
const SCHEMA = `
CREATE TABLE package_info (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE images (marble_image_id TEXT PRIMARY KEY, type TEXT, collection TEXT, file TEXT,
  width INTEGER, height INTEGER, copyright TEXT);
CREATE TABLE image_texts (marble_image_id TEXT, language TEXT, title TEXT, description TEXT,
  subject TEXT, tags TEXT);
CREATE TABLE image_references (marble_image_id TEXT, first_word_id TEXT, last_word_id TEXT,
  book_num INTEGER, first_chapter INTEGER, first_verse INTEGER, last_chapter INTEGER,
  last_verse INTEGER);
CREATE TABLE image_themes (marble_image_id TEXT, theme TEXT);
CREATE TABLE entry_images (lexicon TEXT, entry_id TEXT, marble_image_id TEXT, word_count INTEGER);
`;

// Made-up images in the package's shape. Matthew is book 40: the dove is linked to two words of
// 3:16, the Jordan map to 3:6 and to the range 3:13–4:1, the river photo to 3:5, the baptism
// drawing to the whole of chapter 2, and the lost image has no file.
const ROWS = `
INSERT INTO package_info VALUES ('format','slt-image-set'),('format_version','1');
INSERT INTO images VALUES
  ('WEB-0100_dove','IMG','WEB','WEB-0100_dove.webp',1200,800,'CC0, Pixabay'),
  ('BIBLICA-0001_jordan','MAP','BIBLICA','BIBLICA-0001_jordan.webp',2000,1500,'© Biblica, CC BY-SA 4.0'),
  ('WEB-0200_river','IMG','WEB','WEB-0200_river.webp',1200,900,''),
  ('UBS-0300_baptism','','UBS','UBS-0300_baptism.webp',900,1200,'© United Bible Societies'),
  ('WEB-0400_lost','IMG','WEB',NULL,NULL,NULL,'');
INSERT INTO image_texts VALUES
  ('WEB-0100_dove','en','Dove','A rock dove','ANIMALS','περιστερά'),
  ('WEB-0100_dove','zh-Hans','鸽子','','',''),
  ('WEB-0100_dove','es','Paloma','Una paloma','',''),
  ('BIBLICA-0001_jordan','en','The Jordan valley','','',''),
  ('WEB-0200_river','ru','Река','','',''),
  ('WEB-0400_lost','en','Lost','','','');
INSERT INTO image_references VALUES
  ('WEB-0100_dove','04000301600022','04000301600022',40,3,16,3,16),
  ('WEB-0100_dove','04000301600030','04000301600030',40,3,16,3,16),
  ('BIBLICA-0001_jordan','04000300600010','04000300600010',40,3,6,3,6),
  ('BIBLICA-0001_jordan','04000301300002','04000400100020',40,3,13,4,1),
  ('WEB-0200_river','04000300500002','04000300500002',40,3,5,3,5),
  ('UBS-0300_baptism','04000200100000','04000202300000',40,2,1,2,23),
  ('WEB-0400_lost','04000301600022','04000301600022',40,3,16,3,16);
INSERT INTO entry_images VALUES
  ('SDBG','000002000000000','WEB-0200_river',1),
  ('SDBG','000002000000000','WEB-0100_dove',4);
`;

function addPackage(uri: string, rows = ROWS) {
  const database = new DatabaseSync(':memory:');
  database.exec(SCHEMA);
  database.exec(rows);
  databases.set(uri, database);
}

const titles = (summaries: { title: string }[]) => summaries.map(({ title }) => title);

describe('LibraryImageSet', () => {
  let imageSet: LibraryImageSet;

  beforeEach(async () => {
    addPackage(PACKAGE_URI);
    imageSet = new LibraryImageSet();
    await imageSet.open(PACKAGE_URI);
  });

  afterEach(() => {
    databases.clear();
  });

  it('counts the images and the maps that have a file, an image without a type as an image', async () => {
    expect(await imageSet.getInfo()).toEqual({ isAvailable: true, imageCount: 3, mapCount: 1 });
  });

  it('reports no package when the file is missing or is another kind of package', async () => {
    const none = new LibraryImageSet();
    await none.open('papi-extension://platformLexicalTools/assets/none.sqlite');
    expect(await none.getInfo()).toEqual({ isAvailable: false, imageCount: 0, mapCount: 0 });
    expect(await none.getGroups({ kind: 'images', book: 'MAT', chapter: 3, verse: 16 })).toEqual({
      word: [],
      verse: [],
      chapter: [],
      book: [],
    });

    const otherUri = 'papi-extension://platformLexicalTools/assets/other.sqlite';
    addPackage(
      otherUri,
      ROWS.replace("('format','slt-image-set')", "('format','slt-encyclopedia')"),
    );
    const other = new LibraryImageSet();
    await other.open(otherUri);
    expect((await other.getInfo()).isAvailable).toBe(false);
  });

  describe('getGroups', () => {
    it('lists each image once, in the narrowest group, most linked first, leaving out maps', async () => {
      const groups = await imageSet.getGroups({
        kind: 'images',
        book: 'MAT',
        chapter: 3,
        verse: 16,
        entry: { lexicon: 'SDBG', entryId: '000002000000000' },
      });
      expect(titles(groups.word)).toEqual(['Dove', 'Река']);
      expect(groups.word[0]).toEqual({
        marbleImageId: 'WEB-0100_dove',
        title: 'Dove',
        thumbnailUrl: `${IMAGES}/thumbnails/WEB-0100_dove.webp`,
        linkCount: 4,
      });
      expect(groups.verse).toEqual([]);
      expect(groups.chapter).toEqual([]);
      expect(titles(groups.book)).toEqual(['UBS-0300_baptism']);
    });

    it('finds an image linked to a range in every verse and chapter the range covers', async () => {
      const inRange = await imageSet.getGroups({
        kind: 'maps',
        book: 'MAT',
        chapter: 3,
        verse: 17,
      });
      expect(titles(inRange.verse)).toEqual(['The Jordan valley']);

      const nextChapter = await imageSet.getGroups({
        kind: 'maps',
        book: 'MAT',
        chapter: 4,
        verse: 1,
      });
      expect(titles(nextChapter.verse)).toEqual(['The Jordan valley']);

      const pastIt = await imageSet.getGroups({ kind: 'maps', book: 'MAT', chapter: 4, verse: 2 });
      expect(pastIt.verse).toEqual([]);
      expect(titles(pastIt.chapter)).toEqual(['The Jordan valley']);

      const beforeIt = await imageSet.getGroups({
        kind: 'maps',
        book: 'MAT',
        chapter: 3,
        verse: 12,
      });
      expect(beforeIt.verse).toEqual([]);
    });

    it("keeps maps out of the Images tab's groups and images out of the Maps tab's", async () => {
      const images = await imageSet.getGroups({
        kind: 'images',
        book: 'MAT',
        chapter: 3,
        verse: 6,
      });
      expect(titles([...images.verse, ...images.chapter, ...images.book])).not.toContain(
        'The Jordan valley',
      );
      const maps = await imageSet.getGroups({ kind: 'maps', book: 'MAT', chapter: 3, verse: 16 });
      expect(titles([...maps.verse, ...maps.chapter])).toEqual(['The Jordan valley']);
    });

    it('leaves out images without a file', async () => {
      const groups = await imageSet.getGroups({
        kind: 'images',
        book: 'MAT',
        chapter: 3,
        verse: 16,
      });
      expect(titles(groups.verse)).toEqual(['Dove']);
    });

    it('titles a summary in the first interface language that has one, else English', async () => {
      const chinese = await imageSet.getGroups({
        kind: 'images',
        book: 'MAT',
        chapter: 3,
        verse: 16,
        languages: ['zh-hans'],
      });
      expect(titles(chinese.verse)).toEqual(['鸽子']);
      const french = await imageSet.getGroups({
        kind: 'images',
        book: 'MAT',
        chapter: 3,
        verse: 16,
        languages: ['fr', 'es-419'],
      });
      expect(titles(french.verse)).toEqual(['Paloma']);
      const german = await imageSet.getGroups({
        kind: 'images',
        book: 'MAT',
        chapter: 3,
        verse: 16,
        languages: ['de'],
      });
      expect(titles(german.verse)).toEqual(['Dove']);
    });

    it('lists a picture made in several languages once, in the interface language, else English', async () => {
      // The altar in English, Chinese (Simplified and Traditional) and Spanish, each its own image,
      // all linked to Exodus 27:2 (book 2); the temple plan has an English version without an ending
      const versionsUri = 'papi-extension://platformLexicalTools/assets/versions.sqlite';
      addPackage(
        versionsUri,
        `${ROWS}
        INSERT INTO images VALUES
          ('BOT-0021_altar_en','IMG','BOOT','BOT-0021_altar_en.webp',1200,800,''),
          ('BOT-0021_altar_hans','IMG','BOOT','BOT-0021_altar_hans.webp',1200,800,''),
          ('BOT-0021_altar_hant','IMG','BOOT','BOT-0021_altar_hant.webp',1200,800,''),
          ('BOT-0021_altar_sp','IMG','BOOT','BOT-0021_altar_sp.webp',1200,800,''),
          ('UBS-0020_temple','IMG','UBS','UBS-0020_temple.webp',1200,800,''),
          ('UBS-0020_temple_pt','IMG','UBS','UBS-0020_temple_pt.webp',1200,800,'');
        INSERT INTO image_texts VALUES
          ('BOT-0021_altar_en','en','Horned Altar','','',''),
          ('BOT-0021_altar_hans','zh-Hans','有角的祭坛','','',''),
          ('BOT-0021_altar_sp','es','Altar de piedra con cuernos','','',''),
          ('UBS-0020_temple','en','Temple plan','','',''),
          ('UBS-0020_temple_pt','pt','Planta do templo','','','');
        INSERT INTO image_references VALUES
          ('BOT-0021_altar_en','00202700200010','00202700200010',2,27,2,27,2),
          ('BOT-0021_altar_hans','00202700200010','00202700200010',2,27,2,27,2),
          ('BOT-0021_altar_hant','00202700200010','00202700200010',2,27,2,27,2),
          ('BOT-0021_altar_sp','00202700200010','00202700200010',2,27,2,27,2),
          ('BOT-0021_altar_hans','00202700100000','00202702100000',2,27,1,27,21),
          ('UBS-0020_temple','00202700200010','00202700200010',2,27,2,27,2),
          ('UBS-0020_temple_pt','00202700200010','00202700200010',2,27,2,27,2);`,
      );
      const versions = new LibraryImageSet();
      await versions.open(versionsUri);
      const groups = async (languages?: string[]) =>
        versions.getGroups({ kind: 'images', book: 'EXO', chapter: 27, verse: 2, languages });

      const english = await groups(['en']);
      expect(english.verse.map(({ marbleImageId }) => marbleImageId)).toEqual([
        'BOT-0021_altar_en',
        'UBS-0020_temple',
      ]);
      // the Chinese version, linked to the whole chapter too, is not listed again there
      expect(english.chapter).toEqual([]);
      expect(titles((await groups(['zh-Hans'])).verse)).toEqual(['有角的祭坛', 'Temple plan']);
      expect(titles((await groups(['es-419'])).verse)).toEqual([
        'Altar de piedra con cuernos',
        'Temple plan',
      ]);
      expect(titles((await groups(['pt-BR'])).verse)).toEqual(['Horned Altar', 'Planta do templo']);
      expect(titles((await groups(['de'])).verse)).toEqual(['Horned Altar', 'Temple plan']);
    });
  });

  describe('getDetails', () => {
    it('gives the image with its texts, copyright and references', async () => {
      expect(await imageSet.getDetails({ marbleImageId: 'BIBLICA-0001_jordan' })).toEqual({
        marbleImageId: 'BIBLICA-0001_jordan',
        type: 'MAP',
        collection: 'BIBLICA',
        url: `${IMAGES}/BIBLICA-0001_jordan.webp`,
        width: 2000,
        height: 1500,
        copyright: '© Biblica, CC BY-SA 4.0',
        language: 'en',
        title: 'The Jordan valley',
        description: '',
        subject: '',
        tags: '',
        references: [
          { first: '04000300600010', last: '04000300600010' },
          { first: '04000301300002', last: '04000400100020' },
        ],
      });
    });

    it('falls back to any language when neither the interface language nor English has texts', async () => {
      const details = await imageSet.getDetails({
        marbleImageId: 'WEB-0200_river',
        languages: ['fr'],
      });
      expect(details?.language).toBe('ru');
      expect(details?.title).toBe('Река');
    });

    it('gives nothing for an image without a file or not in the package', async () => {
      expect(await imageSet.getDetails({ marbleImageId: 'WEB-0400_lost' })).toBeUndefined();
      expect(await imageSet.getDetails({ marbleImageId: 'NBG-0001_restricted' })).toBeUndefined();
    });
  });
});
