/**
 * Sample data for the Exegetical research bet: the Hebrew of 1 Chronicles 29:10–13 (David's prayer)
 * word by word, the King James Version (public domain) beside it, and the dictionary entries
 * Genesis 1 and Exodus 1 do not already have.
 *
 * SAMPLE DATA. The Hebrew follows the Westminster Leningrad Codex without accents; lemmas, Strong's
 * numbers and senses are plausible but simplified. Words whose lemma is in the Genesis or Exodus
 * LEXICON use its id and sense numbering.
 */

import type { LexicalEntry, SourceVerse } from './exegetical-hebrew.data';
import { nth, small, w } from './exegetical-words';

/** 1 Chronicles 29:10–13. */
export const FIRST_CHRONICLES_29_VERSES: readonly SourceVerse[] = [
  {
    verse: 10,
    english:
      'Wherefore David blessed the LORD before all the congregation: and David said, Blessed be thou, LORD God of Israel our father, for ever and ever.',
    words: [
      w('וַיְבָרֶךְ', 'barak', 'and blessed', { en: 'blessed', draft: 'bless' }),
      w('דָּוִיד', 'dawid', 'David', { en: 'David', draft: 'David' }),
      small('אֶת־', '(object)'),
      w('יְהוָה', 'yhwh', 'the LORD', { en: 'LORD', draft: 'Lord' }),
      small('לְעֵינֵי', 'before the eyes of', 'before'),
      w('כָּל־', 'kol', 'all', { en: 'all', draft: 'all' }),
      w('הַקָּהָל', 'qahal', 'the assembly', { en: 'congregation', draft: 'peopo' }),
      w('וַיֹּאמֶר', 'amar', 'and said', { en: 'said', draft: 'say' }),
      w('דָּוִיד', 'dawid', 'David', { en: nth('David', 1), draft: nth('David', 1) }),
      w('בָּרוּךְ', 'barak', 'blessed', { en: 'Blessed', draft: nth('bless', 1) }),
      small('אַתָּה', 'you', 'thou'),
      w('יְהוָה', 'yhwh', 'LORD', { en: nth('LORD', 1), draft: nth('Lord', 1) }),
      w('אֱלֹהֵי', 'elohim', 'God of', { en: 'God', draft: 'God' }),
      w('יִשְׂרָאֵל', 'yisrael', 'Israel', { en: 'Israel', draft: 'Israel' }),
      w('אָבִינוּ', 'av', 'our father', { en: 'father', draft: 'fadda' }),
      w('מֵעוֹלָם', 'olam', 'from everlasting', { en: 'for ever', draft: 'foeva' }),
      small('וְעַד־', 'and to'),
      w('עוֹלָם', 'olam', 'everlasting', { en: nth('ever', 1), draft: 'eva' }),
    ],
  },
  {
    verse: 11,
    english:
      'Thine, O LORD, is the greatness, and the power, and the glory, and the victory, and the majesty: for all that is in the heaven and in the earth is thine; thine is the kingdom, O LORD, and thou art exalted as head above all.',
    words: [
      small('לְךָ', 'to you', 'Thine'),
      w('יְהוָה', 'yhwh', 'LORD', { en: 'LORD', draft: 'Lord' }),
      w('הַגְּדֻלָּה', 'gedullah', 'the greatness', { en: 'greatness', draft: 'greatness' }),
      w('וְהַגְּבוּרָה', 'gevurah', 'and the might', { en: 'power', draft: 'power' }),
      w('וְהַתִּפְאֶרֶת', 'tiferet', 'and the glory', { en: 'glory', draft: 'glory' }),
      w('וְהַנֵּצַח', 'netsach', 'and the victory', { en: 'victory', draft: 'win' }),
      w('וְהַהוֹד', 'hod', 'and the majesty', { en: 'majesty', draft: 'majesty' }),
      small('כִּי־', 'for', 'for'),
      w('כֹל', 'kol', 'all', { en: 'all', draft: 'Everyting' }),
      w('בַּשָּׁמַיִם', 'shamayim', 'in the heavens', { en: 'heaven', draft: 'sky' }),
      w('וּבָאָרֶץ', 'erets', 'and in the earth', { en: 'earth', draft: 'earth' }),
      small('לְךָ', 'to you', nth('thine', 1)),
      w('יְהוָה', 'yhwh', 'LORD', { en: nth('LORD', 1), draft: nth('Lord', 1) }),
      w('הַמַּמְלָכָה', 'mamlakah', 'the kingdom', { en: 'kingdom', draft: 'kingdom' }),
      w('וְהַמִּתְנַשֵּׂא', 'nasa', 'and who is exalted', { en: 'exalted', draft: 'high up' }),
      w('לְכֹל', 'kol', 'over all', { en: nth('all', 1), draft: 'everyting' }),
      w('לְרֹאשׁ', 'rosh', 'as head', { en: 'head', draft: 'head' }),
    ],
  },
  {
    verse: 12,
    english:
      'Both riches and honour come of thee, and thou reignest over all; and in thine hand is power and might; and in thine hand it is to make great, and to give strength unto all.',
    words: [
      w('וְהָעֹשֶׁר', 'osher', 'and the riches', { en: 'riches', draft: 'rich stuff' }),
      w('וְהַכָּבוֹד', 'kavod', 'and the honor', { en: 'honour', draft: 'respeck' }),
      w('מִלְּפָנֶיךָ', 'panim', 'from before you', { en: 'of thee', draft: 'from you' }),
      small('וְאַתָּה', 'and you', 'thou'),
      w('מוֹשֵׁל', 'mashal', 'ruling', { en: 'reignest', draft: 'Boss' }),
      w('בַּכֹּל', 'kol', 'over all', { en: 'all', draft: 'everyting' }),
      w('וּבְיָדְךָ', 'yad', 'and in your hand', { en: 'hand', draft: 'hand' }),
      w('כֹּחַ', 'koach', 'power', { en: 'power', draft: 'power' }),
      w('וּגְבוּרָה', 'gevurah', 'and might', { en: 'might', draft: 'strength' }),
      w('וּבְיָדְךָ', 'yad', 'and in your hand', { en: nth('hand', 1), draft: nth('hand', 1) }),
      w('לְגַדֵּל', 'gadal', 'to make great', { en: 'make great', draft: 'big' }),
      w('וּלְחַזֵּק', 'chazaq', 'and to strengthen', { en: 'give strength', draft: 'strong' }),
      w('לַכֹּל', 'kol', 'to all', { en: nth('all', 1), draft: 'anybody' }),
    ],
  },
  {
    verse: 13,
    english: 'Now therefore, our God, we thank thee, and praise thy glorious name.',
    words: [
      small('וְעַתָּה', 'and now', 'Now'),
      w('אֱלֹהֵינוּ', 'elohim', 'our God', { en: 'God', draft: 'God' }),
      w('מוֹדִים', 'yadah', 'thanking', { en: 'thank', draft: 'tanks' }),
      small('אֲנַחְנוּ', 'we', 'we'),
      small('לָךְ', 'to you', 'thee'),
      w('וּמְהַלְלִים', 'halal', 'and praising', { en: 'praise', draft: 'praise' }),
      w('לְשֵׁם', 'shem', 'the name of', { en: 'name', draft: 'name' }),
      w('תִּפְאַרְתֶּךָ', 'tiferet', 'your glory', { en: 'glorious', draft: 'awesome' }),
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

/** A person or place. */
const name = (lemma: string, transliteration: string, strongs: string, gloss: string) =>
  simple(lemma, transliteration, strongs, 'proper noun', gloss);

/**
 * Dictionary entries for 1 Chronicles 29's lemmas that the Genesis and Exodus LEXICONs do not have,
 * by lemma id.
 */
export const FIRST_CHRONICLES_29_LEXICON: Readonly<Record<string, LexicalEntry>> = {
  barak: {
    lemma: 'בָּרַךְ',
    transliteration: 'bārak',
    strongs: 'H1288',
    partOfSpeech: 'verb',
    senses: [
      {
        gloss: 'bless, praise',
        definition: 'To speak good words over someone; said of God, to praise him.',
        domains: ['Worship'],
      },
    ],
  },
  gevurah: {
    lemma: 'גְּבוּרָה',
    transliteration: 'gəbûrâ',
    strongs: 'H1369',
    partOfSpeech: 'noun, feminine',
    senses: [
      { gloss: 'might, power', definition: 'Strength, especially God’s.', domains: ['Strength'] },
    ],
  },
  tiferet: {
    lemma: 'תִּפְאֶרֶת',
    transliteration: 'tipʾeret',
    strongs: 'H8597',
    partOfSpeech: 'noun, feminine',
    senses: [{ gloss: 'glory, splendor', domains: ['Honor'] }],
  },
  yhwh: name('יְהוָה', 'YHWH', 'H3068', 'the LORD (Yahweh)'),
  dawid: name('דָּוִיד', 'dāwîd', 'H1732', 'David'),
  qahal: simple('קָהָל', 'qāhāl', 'H6951', 'noun, masculine', 'assembly, congregation'),
  av: simple('אָב', 'ʾāb', 'H1', 'noun, masculine', 'father, ancestor'),
  olam: simple('עוֹלָם', 'ʿôlām', 'H5769', 'noun, masculine', 'eternity, forever'),
  gedullah: simple('גְּדוּלָּה', 'gədûllâ', 'H1420', 'noun, feminine', 'greatness'),
  netsach: simple('נֵצַח', 'nēṣaḥ', 'H5331', 'noun, masculine', 'victory, perpetuity'),
  hod: simple('הוֹד', 'hôd', 'H1935', 'noun, masculine', 'majesty, splendor'),
  mamlakah: simple('מַמְלָכָה', 'mamlākâ', 'H4467', 'noun, feminine', 'kingdom, reign'),
  nasa: simple('נָשָׂא', 'nāśāʾ', 'H5375', 'verb', 'lift up; (Hithpael) be exalted'),
  rosh: simple('רֹאשׁ', 'rōʾš', 'H7218', 'noun, masculine', 'head'),
  osher: simple('עֹשֶׁר', 'ʿōšer', 'H6239', 'noun, masculine', 'riches, wealth'),
  kavod: simple('כָּבוֹד', 'kābôd', 'H3519', 'noun, masculine', 'honor, glory'),
  mashal: simple('מָשַׁל', 'māšal', 'H4910', 'verb', 'rule, reign'),
  yad: simple('יָד', 'yād', 'H3027', 'noun, feminine', 'hand; power'),
  koach: simple('כֹּחַ', 'kōaḥ', 'H3581', 'noun, masculine', 'strength, power'),
  gadal: simple('גָּדַל', 'gādal', 'H1431', 'verb', 'be great; (Piel) make great'),
  chazaq: simple('חָזַק', 'ḥāzaq', 'H2388', 'verb', 'be strong; (Piel) strengthen'),
  yadah: simple('יָדָה', 'yādâ', 'H3034', 'verb', 'give thanks, praise'),
  halal: simple('הָלַל', 'hālal', 'H1984', 'verb', 'praise'),
};
