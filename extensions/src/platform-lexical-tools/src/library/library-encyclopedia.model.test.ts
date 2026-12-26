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
import { LibraryEncyclopedia } from './library-encyclopedia.model';
/* eslint-enable import/first */

const PACKAGE_URI =
  'papi-extension://platformLexicalTools/assets/encyclopedia-package/MARBLE-en.encyclopedia.sqlite';
const IMAGES = 'papi-extension://platformLexicalTools/assets/image-set/images';

/** The Encyclopedia package's schema (format version 1), as the Alignment tool's exporter writes it */
const SCHEMA = `
CREATE TABLE package_info (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE handbooks (handbook TEXT PRIMARY KEY, seq INTEGER, title TEXT, short_title TEXT,
  attribution TEXT);
CREATE TABLE articles (handbook TEXT, article_key TEXT, parent_key TEXT, seq INTEGER, depth INTEGER,
  title TEXT, thumbnail_image_id TEXT, PRIMARY KEY (handbook, article_key));
CREATE TABLE sections (handbook TEXT, article_key TEXT, seq INTEGER, kind TEXT, heading TEXT,
  subheading TEXT, paragraphs TEXT);
CREATE TABLE section_lemmas (handbook TEXT, article_key TEXT, section_seq INTEGER, seq INTEGER,
  language TEXT, lemma TEXT, transliteration TEXT, "references" TEXT);
CREATE TABLE images (image_id TEXT PRIMARY KEY, file TEXT, width INTEGER, height INTEGER,
  collection TEXT, copyright TEXT, caption TEXT, description TEXT);
CREATE TABLE word_articles (marble_word_id TEXT, book_num INTEGER, chapter INTEGER, verse INTEGER,
  handbook TEXT, article_key TEXT, source TEXT);
CREATE TABLE entry_articles (lexicon TEXT, entry_id TEXT, handbook TEXT, article_key TEXT,
  word_count INTEGER);
`;

// Made-up articles in the package's shape: Fauna's Mammals with Antelope and Apes › Baboon, and
// Realia's Altar. Deuteronomy is book 5, Exodus book 2.
const ROWS = `
INSERT INTO package_info VALUES ('format','slt-encyclopedia'),('format_version','1'),
  ('language','en'),('handbooks','FAUNA,REALIA');
INSERT INTO handbooks VALUES
  ('FAUNA',0,'Animals in the Bible','Fauna','Animals in the Bible © UBS'),
  ('REALIA',1,'Human-made Things in the Bible','Realia','Human-made Things © UBS');
INSERT INTO articles VALUES
  ('FAUNA','2','',0,0,'Mammals',NULL),
  ('FAUNA','2.2','2',1,1,'Antelope','WEB-0006_addax'),
  ('FAUNA','2.3','2',2,1,'Apes',NULL),
  ('FAUNA','2.3.1','2.3',3,2,'Baboon','missing-image'),
  ('REALIA','4','',0,0,'Altar',NULL);
INSERT INTO sections VALUES
  ('FAUNA','2.2',0,'reference','Reference','','[]'),
  ('FAUNA','2.2',1,'discussion','Discussion','',
    '["<img id=\\"WEB-0006_addax\\"/>The <i>dishon</i> of <s>00501400500018</s>.","See <l target=\\"FAUNA:2.3.1\\">Baboon</l>."]'),
  ('FAUNA','2.3.1',0,'references','References','','["<img id=\\"missing-image\\"/>Apes"]');
INSERT INTO section_lemmas VALUES
  ('FAUNA','2.2',0,0,'Hebrew','דִּישׁוֹן','dishon','["00501400500018"]'),
  ('FAUNA','2.3.1',0,0,'Hebrew','קוֹף','qof','["01101002200052"]');
INSERT INTO images VALUES
  ('WEB-0006_addax','WEB-0006_addax.webp',1200,800,'WEB','© Ltshears (Wikimedia Commons)','Addax',''),
  ('missing-image',NULL,NULL,NULL,'WEB','','Gone','');
INSERT INTO word_articles VALUES
  ('00501400500018',5,14,5,'FAUNA','2.2','both'),
  ('00501400500020',5,14,5,'REALIA','4','index'),
  ('00501400600002',5,14,6,'FAUNA','2.3.1','index'),
  ('00501401200002',5,14,12,'FAUNA','2.3.1','index'),
  ('00502700500002',5,27,5,'REALIA','4','handbook'),
  ('00502700600002',5,27,6,'REALIA','4','handbook'),
  ('00502800100002',5,28,1,'FAUNA','2','index'),
  ('00202000100002',2,20,1,'REALIA','4','handbook');
INSERT INTO entry_articles VALUES
  ('SDBH','000001000000000','FAUNA','2.3.1',3),
  ('SDBH','000001000000000','FAUNA','2.2',1);
`;

function addPackage(uri: string, rows = ROWS) {
  const database = new DatabaseSync(':memory:');
  database.exec(SCHEMA);
  database.exec(rows);
  databases.set(uri, database);
}

describe('LibraryEncyclopedia', () => {
  let encyclopedia: LibraryEncyclopedia;

  beforeEach(async () => {
    addPackage(PACKAGE_URI);
    encyclopedia = new LibraryEncyclopedia();
    await encyclopedia.open(PACKAGE_URI, IMAGES);
  });

  afterEach(() => {
    databases.clear();
  });

  describe('getInfo', () => {
    it('lists the handbooks in order', async () => {
      expect(await encyclopedia.getInfo()).toEqual({
        isAvailable: true,
        language: 'en',
        handbooks: [
          {
            handbook: 'FAUNA',
            title: 'Animals in the Bible',
            shortTitle: 'Fauna',
            attribution: 'Animals in the Bible © UBS',
          },
          {
            handbook: 'REALIA',
            title: 'Human-made Things in the Bible',
            shortTitle: 'Realia',
            attribution: 'Human-made Things © UBS',
          },
        ],
      });
    });

    it('says when there is no package', async () => {
      const none = new LibraryEncyclopedia();
      await none.open('papi-extension://platformLexicalTools/assets/none.sqlite', IMAGES);
      expect(await none.getInfo()).toEqual({ isAvailable: false, handbooks: [] });
      expect(await none.getGroups({ book: 'DEU', chapter: 14, verse: 5 })).toEqual({
        word: [],
        verse: [],
        chapter: [],
        book: [],
      });
      expect(await none.getArticle({ handbook: 'FAUNA', articleKey: '2.2' })).toBeUndefined();
    });

    it('refuses a package of another format', async () => {
      const otherUri = 'papi-extension://platformLexicalTools/assets/other.sqlite';
      addPackage(otherUri, ROWS.replace("'slt-encyclopedia'", "'slt-dictionary'"));
      const other = new LibraryEncyclopedia();
      await other.open(otherUri, IMAGES);
      expect((await other.getInfo()).isAvailable).toBe(false);
    });
  });

  describe('getGroups', () => {
    it('puts each article in the narrowest group, most linked first', async () => {
      const groups = await encyclopedia.getGroups({ book: 'DEU', chapter: 14, verse: 5 });
      expect(groups.word).toEqual([]);
      expect(groups.verse.map(({ handbook, articleKey }) => `${handbook}:${articleKey}`)).toEqual([
        'FAUNA:2.2',
        'REALIA:4',
      ]);
      // Baboon is linked twice in the chapter; Altar is already in the verse group
      expect(groups.chapter.map(({ articleKey, linkCount }) => [articleKey, linkCount])).toEqual([
        ['2.3.1', 2],
      ]);
      expect(groups.book.map(({ articleKey }) => articleKey)).toEqual(['2']);
    });

    it('lists the articles of the word’s entry first, and not again below', async () => {
      const groups = await encyclopedia.getGroups({
        book: 'DEU',
        chapter: 14,
        verse: 5,
        entry: { lexicon: 'SDBH', entryId: '000001000000000' },
      });
      expect(groups.word.map(({ articleKey, linkCount }) => [articleKey, linkCount])).toEqual([
        ['2.3.1', 3],
        ['2.2', 1],
      ]);
      expect(groups.verse.map(({ articleKey }) => articleKey)).toEqual(['4']);
      expect(groups.chapter).toEqual([]);
    });

    it('gives each summary its path, lemmas and thumbnail', async () => {
      const groups = await encyclopedia.getGroups({ book: 'DEU', chapter: 14, verse: 5 });
      expect(groups.verse[0]).toEqual({
        handbook: 'FAUNA',
        articleKey: '2.2',
        title: 'Antelope',
        path: ['Mammals'],
        lemmas: ['דִּישׁוֹן'],
        thumbnailUrl: `${IMAGES}/thumbnails/WEB-0006_addax.webp`,
        linkCount: 1,
      });
      // An image that was not found gives no thumbnail
      const chapter = await encyclopedia.getGroups({ book: 'DEU', chapter: 14, verse: 6 });
      expect(chapter.verse[0]).toMatchObject({ articleKey: '2.3.1', path: ['Mammals', 'Apes'] });
      expect(chapter.verse[0].thumbnailUrl).toBeUndefined();
    });

    it('reads only the book asked for', async () => {
      const groups = await encyclopedia.getGroups({ book: 'EXO', chapter: 20, verse: 1 });
      expect(groups.verse.map(({ articleKey }) => articleKey)).toEqual(['4']);
      expect([...groups.chapter, ...groups.book]).toEqual([]);
    });
  });

  describe('getArticle', () => {
    it('reads an article with its path, sections, lemmas and images', async () => {
      const article = await encyclopedia.getArticle({ handbook: 'FAUNA', articleKey: '2.2' });
      expect(article).toEqual({
        handbook: 'FAUNA',
        articleKey: '2.2',
        title: 'Antelope',
        handbookTitle: 'Animals in the Bible',
        attribution: 'Animals in the Bible © UBS',
        path: [{ articleKey: '2', title: 'Mammals' }],
        children: [],
        sections: [
          {
            kind: 'reference',
            heading: 'Reference',
            subheading: '',
            paragraphs: [],
            lemmas: [
              {
                language: 'Hebrew',
                lemma: 'דִּישׁוֹן',
                transliteration: 'dishon',
                references: ['00501400500018'],
              },
            ],
          },
          {
            kind: 'discussion',
            heading: 'Discussion',
            subheading: '',
            paragraphs: [
              '<img id="WEB-0006_addax"/>The <i>dishon</i> of <s>00501400500018</s>.',
              'See <l target="FAUNA:2.3.1">Baboon</l>.',
            ],
            lemmas: [],
          },
        ],
        images: {
          'WEB-0006_addax': {
            imageId: 'WEB-0006_addax',
            url: `${IMAGES}/WEB-0006_addax.webp`,
            width: 1200,
            height: 800,
            copyright: '© Ltshears (Wikimedia Commons)',
            caption: 'Addax',
            description: '',
          },
        },
      });
    });

    it('lists the articles below one, and leaves out images that were not found', async () => {
      const apes = await encyclopedia.getArticle({ handbook: 'FAUNA', articleKey: '2.3' });
      expect(apes?.children).toEqual([{ articleKey: '2.3.1', title: 'Baboon' }]);
      const baboon = await encyclopedia.getArticle({ handbook: 'FAUNA', articleKey: '2.3.1' });
      expect(baboon?.images).toEqual({});
    });

    it('gives nothing for an unknown article', async () => {
      expect(await encyclopedia.getArticle({ handbook: 'FAUNA', articleKey: '9' })).toBeUndefined();
    });
  });

  describe('getArticleVerseWords', () => {
    it("gives the article's words in a verse", async () => {
      const words = await encyclopedia.getArticleVerseWords({
        handbook: 'FAUNA',
        articleKey: '2.3.1',
        first: { book: 'DEU', chapter: 14, verse: 6 },
      });
      expect(words).toEqual(['00501400600002']);
    });

    it("gives the article's words across a range of verses", async () => {
      const words = await encyclopedia.getArticleVerseWords({
        handbook: 'REALIA',
        articleKey: '4',
        first: { book: 'DEU', chapter: 14, verse: 5 },
        last: { book: 'DEU', chapter: 27, verse: 5 },
      });
      expect(words).toEqual(['00501400500020', '00502700500002']);
    });

    it('gives the words a link names, without looking them up', async () => {
      const words = await encyclopedia.getArticleVerseWords({
        handbook: 'FAUNA',
        articleKey: '2.2',
        first: { book: 'DEU', chapter: 14, verse: 5 },
        marbleWordIds: ['00501400500018', '00501400500018'],
      });
      expect(words).toEqual(['00501400500018']);
    });

    it('gives nothing for a verse the article is not linked to', async () => {
      const words = await encyclopedia.getArticleVerseWords({
        handbook: 'FAUNA',
        articleKey: '2.3.1',
        first: { book: 'EXO', chapter: 20, verse: 1 },
      });
      expect(words).toEqual([]);
    });
  });

  describe('getContents', () => {
    it('lists a handbook’s articles in contents order', async () => {
      expect(await encyclopedia.getContents({ handbook: 'FAUNA' })).toEqual([
        { articleKey: '2', parentKey: '', depth: 0, title: 'Mammals' },
        { articleKey: '2.2', parentKey: '2', depth: 1, title: 'Antelope' },
        { articleKey: '2.3', parentKey: '2', depth: 1, title: 'Apes' },
        { articleKey: '2.3.1', parentKey: '2.3', depth: 2, title: 'Baboon' },
      ]);
      expect(await encyclopedia.getContents({ handbook: 'NONE' })).toEqual([]);
    });
  });
});
