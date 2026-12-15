/**
 * Sample data for the Exegetical research bet: the Hebrew of Genesis 1:1–5, 21 and 26–27 word by
 * word, the Berean Standard Bible (public domain) beside it, and a small Hebrew dictionary.
 *
 * SAMPLE DATA. The Hebrew follows the Westminster Leningrad Codex without accents; lemmas, Strong's
 * numbers and senses are plausible but simplified, and the references outside Genesis 1 are
 * illustrative, not a complete or checked concordance. Only the verses above are tagged, so
 * "occurrences in Genesis 1" means occurrences in those verses.
 */

/** A phrase in a verse: its text, and which of its whole-word occurrences (0 = first). */
export type VersePhrase = { text: string; nth: number };

export type HebrewWord = {
  /** The word as written, with its maqqef where it has one. */
  text: string;
  /** Its dictionary entry; undefined for small words that have none (the object marker, "and"). */
  lemmaId?: string;
  /** Word-for-word English, shown under the Hebrew. */
  gloss: string;
  /** The sense of the entry this word has here, counted from 1. */
  sense: number;
  /** What it is translated by in the Berean Standard Bible. */
  english?: VersePhrase;
  /** What it is translated by in the project's draft; undefined where the draft leaves it out. */
  draft?: VersePhrase;
};

export type SourceVerse = { verse: number; words: readonly HebrewWord[]; english: string };

export type ElsewhereOccurrence = { ref: string; text: string };

export type Sense = {
  gloss: string;
  definition?: string;
  domains?: readonly string[];
  /** Verses outside Genesis 1 that use this sense, with the Berean Standard Bible's wording. */
  elsewhere?: readonly ElsewhereOccurrence[];
  /** A note on a verse where this sense is a possible reading, though not the one tagged. */
  alsoReadIn?: { verse: number; note: string };
};

export type LexicalEntry = {
  lemma: string;
  transliteration: string;
  strongs: string;
  partOfSpeech: string;
  senses: readonly Sense[];
};

type WordOptions = { sense?: number; en?: string | VersePhrase; draft?: string | VersePhrase };

const phrase = (value: string | VersePhrase | undefined): VersePhrase | undefined =>
  typeof value === 'string' ? { text: value, nth: 0 } : value;

/** A word with a dictionary entry. */
function w(text: string, lemmaId: string, gloss: string, options: WordOptions = {}): HebrewWord {
  return {
    text,
    lemmaId,
    gloss,
    sense: options.sense ?? 1,
    english: phrase(options.en),
    draft: phrase(options.draft),
  };
}

/** A small word with no dictionary entry. */
function small(text: string, gloss: string, en?: string | VersePhrase): HebrewWord {
  return { text, gloss, sense: 1, english: phrase(en) };
}

const nth = (text: string, index: number): VersePhrase => ({ text, nth: index });

const god = (options: WordOptions & { gloss?: string } = {}) =>
  w('אֱלֹהִים', 'elohim', options.gloss ?? 'God', { en: 'God', draft: 'God', ...options });

/** Genesis 1:1–5, 21 and 26–27. */
export const SOURCE_VERSES: readonly SourceVerse[] = [
  {
    verse: 1,
    english: 'In the beginning God created the heavens and the earth.',
    words: [
      w('בְּרֵאשִׁית', 'reshit', 'In the beginning', {
        en: 'In the beginning',
        draft: 'Da time wen everyting wen start',
      }),
      w('בָּרָא', 'bara', 'created', { en: 'created', draft: 'wen make' }),
      god(),
      small('אֵת', '[object]'),
      w('הַשָּׁמַיִם', 'shamayim', 'the heavens', { en: 'the heavens', draft: 'da heavens' }),
      small('וְאֵת', 'and', 'and'),
      w('הָאָרֶץ', 'erets', 'the earth', { en: 'the earth', draft: 'da earth' }),
    ],
  },
  {
    verse: 2,
    english:
      'Now the earth was formless and void, and darkness was over the surface of the deep. And the Spirit of God was hovering over the surface of the waters.',
    words: [
      w('וְהָאָרֶץ', 'erets', 'Now the earth', { en: 'the earth', draft: 'Da earth' }),
      w('הָיְתָה', 'hayah', 'was', { sense: 2, en: 'was', draft: 'was' }),
      w('תֹהוּ', 'tohu', 'formless', { en: 'formless', draft: 'neva get shape' }),
      w('וָבֹהוּ', 'bohu', 'and void', { en: 'void', draft: 'empty' }),
      w('וְחֹשֶׁךְ', 'choshek', 'and darkness', { en: 'darkness', draft: 'dark' }),
      small('עַל־', 'over', 'over'),
      w('פְּנֵי', 'panim', 'the surface of', { en: 'the surface of', draft: 'da top of' }),
      w('תְהוֹם', 'tehom', 'the deep', { en: 'the deep', draft: 'da deep watta' }),
      w('וְרוּחַ', 'ruach', 'and the Spirit', { en: 'Spirit', draft: 'Spirit' }),
      god({ gloss: 'of God' }),
      w('מְרַחֶפֶת', 'rachaph', 'was hovering', { en: 'was hovering', draft: 'was moving' }),
      small('עַל־', 'over', nth('over', 1)),
      w('פְּנֵי', 'panim', 'the surface of', {
        en: nth('the surface of', 1),
        draft: nth('da top of', 1),
      }),
      w('הַמָּיִם', 'mayim', 'the waters', { en: 'the waters', draft: 'da watta' }),
    ],
  },
  {
    verse: 3,
    english: 'And God said, “Let there be light,” and there was light.',
    words: [
      w('וַיֹּאמֶר', 'amar', 'And said', { en: 'said', draft: 'wen say' }),
      god(),
      w('יְהִי', 'hayah', 'Let there be', { en: 'Let there be', draft: 'Make get' }),
      w('אוֹר', 'or', 'light', { en: 'light', draft: 'light' }),
      w('וַיְהִי־', 'hayah', 'and there was', { en: 'there was', draft: 'had' }),
      w('אוֹר', 'or', 'light', { en: nth('light', 1), draft: nth('light', 1) }),
    ],
  },
  {
    verse: 4,
    english: 'And God saw that the light was good, and He separated the light from the darkness.',
    words: [
      w('וַיַּרְא', 'raah', 'And saw', { en: 'saw', draft: 'wen see' }),
      god(),
      small('אֶת־', '[object]'),
      w('הָאוֹר', 'or', 'the light', { en: 'the light', draft: 'da light' }),
      small('כִּי־', 'that', 'that'),
      w('טוֹב', 'tov', 'good', { en: 'good', draft: 'good' }),
      w('וַיַּבְדֵּל', 'badal', 'and separated', { en: 'separated', draft: 'wen separate' }),
      god({ gloss: 'God', en: 'He', draft: 'he' }),
      small('בֵּין', 'between'),
      w('הָאוֹר', 'or', 'the light', { en: nth('the light', 1), draft: nth('da light', 1) }),
      small('וּבֵין', 'and between', 'from'),
      w('הַחֹשֶׁךְ', 'choshek', 'the darkness', { en: 'the darkness', draft: 'dark' }),
    ],
  },
  {
    verse: 5,
    english:
      'God called the light “day,” and the darkness He called “night.” And there was evening, and there was morning—the first day.',
    words: [
      w('וַיִּקְרָא', 'qara', 'And called', { en: 'called', draft: 'wen call' }),
      god(),
      w('לָאוֹר', 'or', 'the light', { en: 'the light', draft: 'da light' }),
      w('יוֹם', 'yom', 'day', { en: 'day', draft: 'day' }),
      w('וְלַחֹשֶׁךְ', 'choshek', 'and the darkness', {
        en: 'the darkness',
        draft: 'da dark',
      }),
      w('קָרָא', 'qara', 'He called', { en: nth('called', 1), draft: nth('wen call', 1) }),
      w('לָיְלָה', 'laylah', 'night', { en: 'night', draft: 'night' }),
      w('וַיְהִי־', 'hayah', 'and there was', { en: 'there was', draft: 'Had' }),
      w('עֶרֶב', 'erev', 'evening', { en: 'evening', draft: 'evening' }),
      w('וַיְהִי־', 'hayah', 'and there was', { en: nth('there was', 1), draft: 'had' }),
      w('בֹקֶר', 'boqer', 'morning', { en: 'morning', draft: 'morning' }),
      w('יוֹם', 'yom', 'day', { sense: 2, en: nth('day', 1), draft: nth('day', 1) }),
      w('אֶחָד', 'echad', 'the first', { sense: 2, en: 'first', draft: 'first' }),
    ],
  },
  {
    verse: 21,
    english:
      'So God created the great sea creatures and every living thing that moves, with which the waters teemed according to their kinds, and every bird of flight after its kind. And God saw that it was good.',
    words: [
      w('וַיִּבְרָא', 'bara', 'So created', { en: 'created', draft: 'wen make' }),
      god(),
      small('אֶת־', '[object]'),
      w('הַתַּנִּינִם', 'tannin', 'the sea creatures', {
        en: 'sea creatures',
        draft: 'sea creatures',
      }),
      w('הַגְּדֹלִים', 'gadol', 'great', { en: 'great', draft: 'big' }),
      small('וְאֵת', 'and'),
      w('כָּל־', 'kol', 'every', { en: 'every', draft: 'every' }),
      w('נֶפֶשׁ', 'nephesh', 'creature', { en: 'thing', draft: 'ting' }),
      w('הַחַיָּה', 'chay', 'living', { en: 'living', draft: 'living' }),
      w('הָרֹמֶשֶׂת', 'ramas', 'that moves', { en: 'moves', draft: 'move' }),
      small('אֲשֶׁר', 'which', 'which'),
      w('שָׁרְצוּ', 'sharats', 'teemed', { en: 'teemed' }),
      w('הַמַּיִם', 'mayim', 'the waters', { en: 'the waters', draft: 'da watta' }),
      w('לְמִינֵהֶם', 'min', 'according to their kinds', { en: 'kinds', draft: 'kine' }),
      small('וְאֵת', 'and'),
      w('כָּל־', 'kol', 'every', { en: nth('every', 1), draft: nth('every', 1) }),
      w('עוֹף', 'oph', 'bird', { en: 'bird', draft: 'bird' }),
      w('כָּנָף', 'kanaph', 'of wing', { en: 'flight', draft: 'wings' }),
      w('לְמִינֵהוּ', 'min', 'according to its kind', { en: 'kind', draft: nth('kine', 1) }),
      w('וַיַּרְא', 'raah', 'And saw', { en: 'saw', draft: 'wen see' }),
      god({ en: nth('God', 1), draft: nth('God', 1) }),
      small('כִּי־', 'that', nth('that', 1)),
      w('טוֹב', 'tov', 'good', { en: 'good', draft: 'good' }),
    ],
  },
  {
    verse: 26,
    english:
      'Then God said, “Let Us make man in Our image, after Our likeness, to rule over the fish of the sea and the birds of the air, over the livestock, and over all the earth itself and every creature that crawls upon it.”',
    words: [
      w('וַיֹּאמֶר', 'amar', 'And said', { en: 'said', draft: 'wen say' }),
      god(),
      w('נַעֲשֶׂה', 'asah', 'Let Us make', { en: 'make', draft: 'make' }),
      w('אָדָם', 'adam', 'man', { en: 'man', draft: 'people' }),
      w('בְּצַלְמֵנוּ', 'tselem', 'in Our image', { en: 'image', draft: 'look jalike' }),
      w('כִּדְמוּתֵנוּ', 'demut', 'after Our likeness', { en: 'likeness', draft: 'like us' }),
      w('וְיִרְדּוּ', 'radah', 'and let them rule', { en: 'rule', draft: 'in charge' }),
      w('בִדְגַת', 'dagah', 'over the fish', { en: 'fish', draft: 'fish' }),
      w('הַיָּם', 'yam', 'of the sea', { en: 'sea', draft: 'ocean' }),
      w('וּבְעוֹף', 'oph', 'and the birds', { en: 'birds', draft: 'birds' }),
      w('הַשָּׁמַיִם', 'shamayim', 'of the air', { en: 'air', draft: 'sky' }),
      w('וּבַבְּהֵמָה', 'behemah', 'and the livestock', {
        en: 'livestock',
        draft: 'animals fo raise',
      }),
      w('וּבְכָל־', 'kol', 'and over all', { en: 'all', draft: 'all' }),
      w('הָאָרֶץ', 'erets', 'the earth', { en: 'the earth', draft: 'da earth' }),
      w('וּבְכָל־', 'kol', 'and every', { en: 'every', draft: 'every' }),
      w('הָרֶמֶשׂ', 'remes', 'creeping thing', { en: 'creature', draft: 'creature' }),
      w('הָרֹמֵשׂ', 'ramas', 'that creeps', { en: 'crawls', draft: 'crawl' }),
      small('עַל־', 'upon', 'upon'),
      w('הָאָרֶץ', 'erets', 'the earth', { en: 'it', draft: nth('da earth', 1) }),
    ],
  },
  {
    verse: 27,
    english:
      'So God created man in His own image; in the image of God He created him; male and female He created them.',
    words: [
      w('וַיִּבְרָא', 'bara', 'So created', { en: 'created', draft: 'wen make' }),
      god(),
      small('אֶת־', '[object]'),
      w('הָאָדָם', 'adam', 'man', { en: 'man', draft: 'people' }),
      w('בְּצַלְמוֹ', 'tselem', 'in His own image', { en: 'image', draft: 'look jalike' }),
      w('בְּצֶלֶם', 'tselem', 'in the image of', {
        en: nth('image', 1),
        draft: nth('look jalike', 1),
      }),
      god({ en: nth('God', 1), draft: nth('God', 1) }),
      w('בָּרָא', 'bara', 'He created', { en: nth('created', 1), draft: nth('wen make', 1) }),
      small('אֹתוֹ', 'him', 'him'),
      w('זָכָר', 'zakar', 'male', { en: 'male', draft: 'male' }),
      w('וּנְקֵבָה', 'neqevah', 'and female', { en: 'female', draft: 'female' }),
      w('בָּרָא', 'bara', 'He created', { en: nth('created', 2), draft: nth('wen make', 2) }),
      small('אֹתָם', 'them', 'them'),
    ],
  },
];

/** An entry with one sense and nothing more to say about it. */
const simple = (
  lemma: string,
  transliteration: string,
  strongs: string,
  partOfSpeech: string,
  gloss: string,
): LexicalEntry => ({ lemma, transliteration, strongs, partOfSpeech, senses: [{ gloss }] });

/** The dictionary, by lemma id. */
export const LEXICON: Readonly<Record<string, LexicalEntry>> = {
  bara: {
    lemma: 'בָּרָא',
    transliteration: 'bārāʾ',
    strongs: 'H1254',
    partOfSpeech: 'verb',
    senses: [
      {
        gloss: 'create',
        definition:
          'To bring something new into being. In this stem the subject is always God, and no material is named.',
        domains: ['Create', 'Deity'],
        elsewhere: [
          { ref: 'GEN 2:3', text: 'the work of creation that He had accomplished' },
          { ref: 'GEN 5:2', text: 'Male and female He created them' },
          { ref: 'PSA 51:10', text: 'Create in me a clean heart, O God' },
          { ref: 'ISA 40:26', text: 'Who created all these?' },
          { ref: 'ISA 65:17', text: 'For behold, I will create new heavens and a new earth' },
        ],
      },
      {
        gloss: 'clear (land), cut down',
        definition: 'To clear ground of trees so that it can be lived in or farmed.',
        domains: ['Agriculture', 'Cut'],
        elsewhere: [
          { ref: 'JOS 17:15', text: 'go up to the forest and clear for yourselves a place' },
          { ref: 'JOS 17:18', text: 'it is a forest; clear it' },
        ],
      },
      {
        gloss: 'make fat',
        definition: 'To fatten oneself, to grow fat on the best of something.',
        domains: ['Food'],
        elsewhere: [{ ref: '1SA 2:29', text: 'fattening yourselves on the choicest parts' }],
      },
    ],
  },
  elohim: {
    lemma: 'אֱלֹהִים',
    transliteration: 'ʾĕlōhîm',
    strongs: 'H430',
    partOfSpeech: 'noun, masculine plural',
    senses: [
      {
        gloss: 'God',
        definition:
          'The God of Israel. Plural in form but singular in meaning: the verbs with it are singular.',
        domains: ['Deity'],
        elsewhere: [
          { ref: 'GEN 2:3', text: 'Then God blessed the seventh day' },
          { ref: 'EXO 3:6', text: 'I am the God of your father' },
          { ref: 'DEU 6:4', text: 'The LORD our God, the LORD is One' },
        ],
      },
      {
        gloss: 'gods',
        definition: 'The gods of other nations, or the images that stand for them.',
        domains: ['Deity', 'Religious practice'],
        elsewhere: [
          { ref: 'EXO 20:3', text: 'You shall have no other gods before Me' },
          { ref: 'DEU 6:14', text: 'Do not follow other gods' },
          { ref: 'JOS 24:15', text: 'whether the gods your fathers served' },
        ],
      },
      {
        gloss: 'divine beings',
        definition: 'Heavenly beings who serve God, or the members of his council.',
        domains: ['Supernatural beings'],
        elsewhere: [
          { ref: 'PSA 8:5', text: 'You made him a little lower than the angels' },
          { ref: 'PSA 82:1', text: 'He judges among the gods' },
        ],
      },
    ],
  },
  reshit: {
    lemma: 'רֵאשִׁית',
    transliteration: 'rēʾšît',
    strongs: 'H7225',
    partOfSpeech: 'noun, feminine',
    senses: [
      {
        gloss: 'beginning',
        definition: 'The first part of a period of time.',
        domains: ['Time'],
        elsewhere: [
          { ref: 'JOB 8:7', text: 'Though your beginnings were modest' },
          { ref: 'ECC 7:8', text: 'The end of a matter is better than the beginning' },
        ],
      },
      {
        gloss: 'firstfruits, the best',
        definition: 'The first and best part of a harvest, given to God.',
        domains: ['Agriculture', 'Offering'],
        elsewhere: [
          { ref: 'EXO 23:19', text: 'Bring the best of the firstfruits of your soil' },
          { ref: 'PRO 3:9', text: 'with the firstfruits of all your crops' },
        ],
      },
      {
        gloss: 'foremost, chief',
        domains: ['Status'],
        elsewhere: [{ ref: 'AMO 6:1', text: 'the notable men of the foremost nation' }],
      },
    ],
  },
  shamayim: {
    lemma: 'שָׁמַיִם',
    transliteration: 'šāmayim',
    strongs: 'H8064',
    partOfSpeech: 'noun, masculine plural',
    senses: [
      {
        gloss: 'heavens, sky',
        definition: 'The sky above the earth, where birds fly and the sun, moon and stars are.',
        domains: ['Sky'],
        elsewhere: [{ ref: 'GEN 7:11', text: 'the floodgates of the heavens were opened' }],
      },
      {
        gloss: 'heaven',
        definition: 'The place where God lives.',
        domains: ['Deity', 'Location'],
        elsewhere: [
          { ref: 'DEU 26:15', text: 'Look down from Your holy dwelling, from heaven' },
          { ref: '1KI 8:30', text: 'May You hear from heaven, Your dwelling place' },
        ],
      },
    ],
  },
  erets: {
    lemma: 'אֶרֶץ',
    transliteration: 'ʾereṣ',
    strongs: 'H776',
    partOfSpeech: 'noun, feminine',
    senses: [
      {
        gloss: 'earth',
        definition: 'The whole world, as distinct from the sky and the sea.',
        domains: ['Earth'],
        elsewhere: [
          { ref: 'PSA 24:1', text: 'The earth is the LORD’s, and the fullness thereof' },
          { ref: 'ISA 6:3', text: 'the whole earth is full of His glory' },
        ],
      },
      {
        gloss: 'land, country',
        definition: 'The territory of a people.',
        domains: ['Location', 'Nation'],
        elsewhere: [
          { ref: 'GEN 12:1', text: 'Leave your country' },
          { ref: 'EXO 3:8', text: 'a land flowing with milk and honey' },
        ],
      },
      {
        gloss: 'ground',
        domains: ['Earth'],
        elsewhere: [{ ref: 'GEN 18:2', text: 'and bowed low to the ground' }],
      },
    ],
  },
  hayah: {
    lemma: 'הָיָה',
    transliteration: 'hāyâ',
    strongs: 'H1961',
    partOfSpeech: 'verb',
    senses: [
      {
        gloss: 'come into being, happen',
        definition: 'To begin to exist, or to take place.',
        domains: ['Exist', 'Happen'],
        elsewhere: [{ ref: 'GEN 4:3', text: 'So in the course of time' }],
      },
      {
        gloss: 'be',
        definition: 'To be in a state or condition.',
        domains: ['Exist'],
        elsewhere: [{ ref: 'GEN 3:1', text: 'Now the serpent was more crafty' }],
      },
    ],
  },
  ruach: {
    lemma: 'רוּחַ',
    transliteration: 'rûaḥ',
    strongs: 'H7307',
    partOfSpeech: 'noun, feminine',
    senses: [
      {
        gloss: 'Spirit (of God)',
        definition: 'God’s own presence and power at work in the world and in people.',
        domains: ['Deity', 'Power'],
        elsewhere: [
          { ref: '1SA 16:13', text: 'the Spirit of the LORD rushed upon David' },
          { ref: 'PSA 51:11', text: 'do not take Your Holy Spirit from me' },
          { ref: 'ISA 11:2', text: 'The Spirit of the LORD will rest on Him' },
        ],
      },
      {
        gloss: 'wind',
        definition: 'Moving air, often a strong wind that God sends.',
        domains: ['Weather'],
        elsewhere: [
          { ref: 'GEN 8:1', text: 'God sent a wind over the earth' },
          { ref: 'EXO 14:21', text: 'the LORD drove back the sea with a strong east wind' },
          { ref: 'PSA 1:4', text: 'like chaff driven off by the wind' },
        ],
        alsoReadIn: {
          verse: 2,
          note: 'Some translations read “a mighty wind” or “a wind from God” in GEN 1:2.',
        },
      },
      {
        gloss: 'breath',
        definition: 'The breath of a living being; the life that breath stands for.',
        domains: ['Life', 'Body'],
        elsewhere: [
          { ref: 'GEN 6:17', text: 'every creature under the heavens that has the breath of life' },
          { ref: 'GEN 7:15', text: 'every creature that has the breath of life' },
          { ref: 'PSA 104:29', text: 'when You take away their breath, they die' },
        ],
      },
      {
        gloss: 'spirit, mood',
        definition: 'A person’s inner self: their mind, courage or state of mind.',
        domains: ['Emotion', 'Mind'],
        elsewhere: [
          { ref: 'GEN 41:8', text: 'in the morning his spirit was troubled' },
          { ref: 'GEN 45:27', text: 'the spirit of their father Jacob was revived' },
        ],
      },
    ],
  },
  or: {
    lemma: 'אוֹר',
    transliteration: 'ʾôr',
    strongs: 'H216',
    partOfSpeech: 'noun, masculine',
    senses: [
      {
        gloss: 'light',
        definition: 'Light that lets people see: daylight, or the light of the sun and stars.',
        domains: ['Light'],
        elsewhere: [
          { ref: 'ECC 11:7', text: 'Light is sweet, and it pleases the eyes to see the sun' },
          { ref: 'EXO 10:23', text: 'yet all the Israelites had light in their dwellings' },
        ],
      },
      {
        gloss: 'light (life, salvation)',
        definition: 'What gives life, guidance or rescue, spoken of as light.',
        domains: ['Light', 'Salvation'],
        elsewhere: [
          { ref: 'PSA 27:1', text: 'The LORD is my light and my salvation' },
          { ref: 'PSA 119:105', text: 'Your word is a lamp to my feet and a light to my path' },
          { ref: 'ISA 9:2', text: 'The people walking in darkness have seen a great light' },
        ],
      },
    ],
  },
  choshek: {
    lemma: 'חֹשֶׁךְ',
    transliteration: 'ḥōšek',
    strongs: 'H2822',
    partOfSpeech: 'noun, masculine',
    senses: [
      {
        gloss: 'darkness',
        definition: 'The absence of light.',
        domains: ['Light'],
        elsewhere: [{ ref: 'EXO 10:22', text: 'there was total darkness in all the land' }],
      },
      {
        gloss: 'darkness (distress)',
        definition: 'Trouble, ignorance or death, spoken of as darkness.',
        domains: ['Trouble'],
        elsewhere: [
          { ref: 'PSA 107:10', text: 'Some sat in darkness and in the shadow of death' },
          { ref: 'ISA 9:2', text: 'The people walking in darkness' },
        ],
      },
    ],
  },
  yom: {
    lemma: 'יוֹם',
    transliteration: 'yôm',
    strongs: 'H3117',
    partOfSpeech: 'noun, masculine',
    senses: [
      {
        gloss: 'daytime',
        definition: 'The hours of daylight, as opposed to night.',
        domains: ['Time'],
        elsewhere: [{ ref: 'GEN 8:22', text: 'day and night shall never cease' }],
      },
      {
        gloss: 'day',
        definition: 'A whole day, from evening to evening.',
        domains: ['Time'],
        elsewhere: [{ ref: 'EXO 20:11', text: 'For in six days the LORD made the heavens' }],
      },
      {
        gloss: 'time, when',
        definition: 'A period of time, or the time when something happens.',
        domains: ['Time'],
        elsewhere: [{ ref: 'GEN 2:4', text: 'when the LORD God made them' }],
      },
    ],
  },
  echad: {
    lemma: 'אֶחָד',
    transliteration: 'ʾeḥād',
    strongs: 'H259',
    partOfSpeech: 'number',
    senses: [
      {
        gloss: 'one',
        domains: ['Number'],
        elsewhere: [{ ref: 'DEU 6:4', text: 'the LORD is One' }],
      },
      {
        gloss: 'first',
        domains: ['Number', 'Time'],
        elsewhere: [{ ref: 'GEN 8:13', text: 'on the first day of the first month' }],
      },
    ],
  },
  qara: {
    lemma: 'קָרָא',
    transliteration: 'qārāʾ',
    strongs: 'H7121',
    partOfSpeech: 'verb',
    senses: [
      {
        gloss: 'name, call',
        definition: 'To give someone or something a name.',
        domains: ['Name'],
        elsewhere: [{ ref: 'GEN 2:19', text: 'whatever the man called each living creature' }],
      },
      {
        gloss: 'call out, proclaim',
        domains: ['Speak'],
        elsewhere: [{ ref: 'ISA 40:6', text: 'A voice says, “Cry out!”' }],
      },
      {
        gloss: 'summon',
        domains: ['Speak'],
        elsewhere: [{ ref: 'GEN 12:18', text: 'So Pharaoh summoned Abram' }],
      },
    ],
  },
  tov: {
    lemma: 'טוֹב',
    transliteration: 'ṭôb',
    strongs: 'H2896',
    partOfSpeech: 'adjective',
    senses: [
      {
        gloss: 'good, pleasing',
        definition: 'As it should be; pleasing to look at or to use.',
        domains: ['Good'],
        elsewhere: [{ ref: 'GEN 2:9', text: 'every tree that was pleasing to the eye' }],
      },
      {
        gloss: 'good (morally)',
        domains: ['Good', 'Behavior'],
        elsewhere: [{ ref: 'MIC 6:8', text: 'He has shown you, O man, what is good' }],
      },
    ],
  },
  tannin: {
    lemma: 'תַּנִּין',
    transliteration: 'tannîn',
    strongs: 'H8577',
    partOfSpeech: 'noun, masculine',
    senses: [
      {
        gloss: 'sea creature',
        definition: 'A large creature that lives in the sea.',
        domains: ['Animal'],
        elsewhere: [
          { ref: 'PSA 148:7', text: 'Praise the LORD from the earth, all great sea creatures' },
        ],
      },
      {
        gloss: 'serpent',
        domains: ['Animal'],
        elsewhere: [{ ref: 'EXO 7:9', text: 'and it will become a serpent' }],
      },
    ],
  },
  nephesh: {
    lemma: 'נֶפֶשׁ',
    transliteration: 'nepeš',
    strongs: 'H5315',
    partOfSpeech: 'noun, feminine',
    senses: [
      {
        gloss: 'living being, creature',
        domains: ['Life'],
        elsewhere: [{ ref: 'GEN 2:7', text: 'and the man became a living being' }],
      },
      {
        gloss: 'soul, inner self',
        domains: ['Mind', 'Emotion'],
        elsewhere: [{ ref: 'PSA 42:1', text: 'so my soul longs after You, O God' }],
      },
    ],
  },
  kanaph: {
    lemma: 'כָּנָף',
    transliteration: 'kānāp',
    strongs: 'H3671',
    partOfSpeech: 'noun, feminine',
    senses: [
      {
        gloss: 'wing',
        domains: ['Animal', 'Body'],
        elsewhere: [{ ref: 'RUT 2:12', text: 'under whose wings you have taken refuge' }],
      },
      {
        gloss: 'edge of a garment',
        domains: ['Clothing'],
        elsewhere: [{ ref: 'RUT 3:9', text: 'Spread the corner of your garment over me' }],
      },
    ],
  },
  adam: {
    lemma: 'אָדָם',
    transliteration: 'ʾādām',
    strongs: 'H120',
    partOfSpeech: 'noun, masculine',
    senses: [
      {
        gloss: 'humankind, people',
        definition: 'Human beings as a whole, men and women together.',
        domains: ['People'],
        elsewhere: [{ ref: 'GEN 6:7', text: 'I will blot out man, whom I have created' }],
      },
      {
        gloss: 'Adam',
        definition: 'The name of the first man.',
        domains: ['Name'],
        elsewhere: [{ ref: 'GEN 5:1', text: 'This is the book of the generations of Adam' }],
      },
    ],
  },
  tselem: {
    lemma: 'צֶלֶם',
    transliteration: 'ṣelem',
    strongs: 'H6754',
    partOfSpeech: 'noun, masculine',
    senses: [
      {
        gloss: 'image, likeness',
        definition:
          'Something that resembles and represents another; in Genesis 1, people represent God on the earth.',
        domains: ['Resemble', 'Represent'],
        elsewhere: [
          { ref: 'GEN 5:3', text: 'he had a son in his own likeness, in his own image' },
          { ref: 'GEN 9:6', text: 'for in His own image God has made mankind' },
        ],
      },
      {
        gloss: 'idol',
        definition: 'A carved or cast image of a god.',
        domains: ['Religious practice'],
        elsewhere: [
          { ref: 'NUM 33:52', text: 'destroy all their molten images' },
          { ref: '2KI 11:18', text: 'they smashed the altars and idols' },
          { ref: 'AMO 5:26', text: 'the images you made for yourselves' },
        ],
      },
      {
        gloss: 'shadow, phantom',
        definition: 'Something without substance, that passes away.',
        domains: ['Transience'],
        elsewhere: [
          { ref: 'PSA 39:6', text: 'Surely every man goes about like a phantom' },
          { ref: 'PSA 73:20', text: 'You will despise their form' },
        ],
      },
    ],
  },
  amar: simple('אָמַר', 'ʾāmar', 'H559', 'verb', 'say'),
  tohu: simple('תֹּהוּ', 'tōhû', 'H8414', 'noun, masculine', 'formlessness, waste'),
  bohu: simple('בֹּהוּ', 'bōhû', 'H922', 'noun, masculine', 'emptiness'),
  panim: simple('פָּנִים', 'pānîm', 'H6440', 'noun, masculine plural', 'face, surface'),
  tehom: simple('תְּהוֹם', 'təhôm', 'H8415', 'noun, feminine', 'the deep, ocean'),
  rachaph: simple('רָחַף', 'rāḥap', 'H7363', 'verb', 'hover'),
  mayim: simple('מַיִם', 'mayim', 'H4325', 'noun, masculine plural', 'water, waters'),
  raah: simple('רָאָה', 'rāʾâ', 'H7200', 'verb', 'see'),
  badal: simple('בָּדַל', 'bādal', 'H914', 'verb', 'separate'),
  laylah: simple('לַיְלָה', 'laylâ', 'H3915', 'noun, masculine', 'night'),
  erev: simple('עֶרֶב', 'ʿereb', 'H6153', 'noun, masculine', 'evening'),
  boqer: simple('בֹּקֶר', 'bōqer', 'H1242', 'noun, masculine', 'morning'),
  gadol: simple('גָּדוֹל', 'gādôl', 'H1419', 'adjective', 'great, large'),
  kol: simple('כֹּל', 'kōl', 'H3605', 'noun, masculine', 'all, every'),
  chay: simple('חַי', 'ḥay', 'H2416', 'adjective', 'living, alive'),
  ramas: simple('רָמַשׂ', 'rāmaś', 'H7430', 'verb', 'creep, move about'),
  sharats: simple('שָׁרַץ', 'šāraṣ', 'H8317', 'verb', 'swarm, teem'),
  min: simple('מִין', 'mîn', 'H4327', 'noun, masculine', 'kind, species'),
  oph: simple('עוֹף', 'ʿôp', 'H5775', 'noun, masculine', 'birds, flying creatures'),
  asah: simple('עָשָׂה', 'ʿāśâ', 'H6213', 'verb', 'make, do'),
  demut: simple('דְּמוּת', 'dəmût', 'H1823', 'noun, feminine', 'likeness'),
  radah: simple('רָדָה', 'rādâ', 'H7287', 'verb', 'rule, have dominion'),
  dagah: simple('דָּגָה', 'dāgâ', 'H1710', 'noun, feminine', 'fish'),
  yam: simple('יָם', 'yām', 'H3220', 'noun, masculine', 'sea'),
  behemah: simple('בְּהֵמָה', 'bəhēmâ', 'H929', 'noun, feminine', 'livestock, animals'),
  remes: simple('רֶמֶשׂ', 'remeś', 'H7431', 'noun, masculine', 'creeping things'),
  zakar: simple('זָכָר', 'zākār', 'H2145', 'noun, masculine', 'male'),
  neqevah: simple('נְקֵבָה', 'nəqēbâ', 'H5347', 'noun, feminine', 'female'),
};

/** Where one Hebrew word of the sample verses is. */
export type WordLocation = { verse: number; index: number };

/** One place in the sample verses that uses an entry. */
export type ChapterOccurrence = WordLocation & { word: HebrewWord };

/** The sample verses' words that use an entry, in verse order. */
export function chapterOccurrences(lemmaId: string, sense?: number): ChapterOccurrence[] {
  return SOURCE_VERSES.flatMap(({ verse, words }) =>
    words.flatMap((word, index) =>
      word.lemmaId === lemmaId && (sense === undefined || word.sense === sense)
        ? [{ verse, index, word }]
        : [],
    ),
  );
}

export function wordAt(location: WordLocation | undefined): HebrewWord | undefined {
  if (!location) return undefined;
  return SOURCE_VERSES.find(({ verse }) => verse === location.verse)?.words[location.index];
}

/**
 * Where a phrase is in a text: its `nth` whole-word occurrence (a match inside a longer word, such
 * as "he" in "the", does not count). Undefined when the text no longer has it.
 */
export function findPhrase(
  text: string,
  { text: needle, nth: index }: VersePhrase,
): { start: number; end: number } | undefined {
  const isLetter = (char: string | undefined) => !!char && /[\p{L}\p{N}]/u.test(char);
  let found = -1;
  let from = text.indexOf(needle);
  while (from >= 0) {
    const end = from + needle.length;
    if (!isLetter(text[from - 1]) && !isLetter(text[end])) {
      found += 1;
      if (found === index) return { start: from, end };
    }
    from = text.indexOf(needle, from + 1);
  }
  return undefined;
}

/** A run of a text: plain, or one of the phrases asked for. */
export type TextRun<Id> = { text: string; start: number; id?: Id };

/**
 * Splits a text into runs at the given phrases, in text order. A phrase the text no longer has, or
 * one that overlaps an earlier phrase, is left out.
 */
export function splitByPhrases<Id>(
  text: string,
  phrases: readonly { phrase: VersePhrase; id: Id }[],
): TextRun<Id>[] {
  const found = phrases
    .flatMap(({ phrase: wanted, id }) => {
      const range = findPhrase(text, wanted);
      return range ? [{ ...range, id }] : [];
    })
    .sort((a, b) => a.start - b.start);
  const runs: TextRun<Id>[] = [];
  let at = 0;
  found.forEach(({ start, end, id }) => {
    if (start < at) return;
    if (start > at) runs.push({ text: text.slice(at, start), start: at });
    runs.push({ text: text.slice(start, end), start, id });
    at = end;
  });
  if (at < text.length) runs.push({ text: text.slice(at), start: at });
  return runs;
}
