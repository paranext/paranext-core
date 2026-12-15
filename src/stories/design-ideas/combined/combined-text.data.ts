/**
 * The project text every combined-design bet works on: a Hawaiʻi Pidgin (Hawaiʻi Creole English)
 * draft of Genesis 1, the chapter the Simple window's project editor shows. It is the sketch's own
 * wording, written in everyday Pidgin spelling ("da", "wen", "an", "fo", "kine").
 *
 * The draft carries a few deliberate slips for the Checking Assistant and basic checks to find
 * (they are listed in {@link DRAFT_SLIPS}); keep them when editing the text, or update that list.
 */

/** Book and chapter the project editor shows. */
export const COMBINED_BOOK = 'GEN';
export const COMBINED_BOOK_NAME = 'Genesis';
export const COMBINED_CHAPTER = 1;

/** Genesis 1:1–31, verse 1 first. */
export const DRAFT_GENESIS_1: readonly string[] = [
  'Da time wen everyting wen start, God wen make da heavens an da earth.',
  'Da earth neva get shape an was empty, an was dark all ova da top of da deep watta. God’s Spirit was moving ova da top of da watta.',
  'Den God wen say, “Make get light.” An had light.',
  'God wen see dat da light was good, an he wen separate da light from da da dark.',
  'God wen call da light “day,” an da dark he wen call “night.” Had evening an had morning, da first day.',
  'Den God wen say, “Make get one roof in da middle of da watta, fo separate watta from watta.',
  'So God wen make da roof an separate da watta undah da roof from da watta on top. An dass wat wen happen.',
  'God wen call da roof “sky.” Had evening an had morning, da second day.',
  'Den God wen say, “Make da watta undah da sky come togedda in one place, an make da dry groun show up.” An dass wat wen happen.',
  'God wen call da dry groun “land,” an da watta dat wen come togedda he wen call “ocean.” An God wen see dat was good.',
  'Den god wen say, “Make da land grow plants: plants dat make seed an trees dat get fruit wit seed inside, each one jalike its own kine.” An dass wat wen happen.',
  'Da land wen grow plants: plants dat make seed, each one jalike dea own kine, an trees dat get fruit wit seed inside, each one jalike dea own kine. An God wen see dat was good.',
  'Had evening an had morning, da third day.',
  'Den God wen say, “Make get lights in da roof of da sky fo separate da day from da night. Make dem be signs fo show da seasons, da days an da years ,',
  'an make dem be lights in da roof of da sky fo shine light on da earth.” An dass wat wen happen.',
  'God wen make da two big lights — da bigga light fo rule da day an da smalla light fo rule da night. He wen make da stars too.',
  'God wen put dem in da roof of da sky fo shine light on da earth,',
  'fo rule ova da day an ova da night, an fo separate da light from da dark. An God wen see dat was good.',
  'Had evening an had morning, da fourth day.',
  'Den God wen say, “Make da watta come full wit living tings, an make da birds fly ova da earth, across da roof of da sky.”',
  'So God wen make da big sea creatures an every living ting dat move around in da watta, each one jalike dea own kine, an every bird wit wings, each one jalike its own kine. An God wen see dat was good.',
  'God wen bless dem an say, “Make plenny babies an come plenny, an fill up da watta in da ocean, an make da birds come plenny on da earth.”',
  'Had evening an had morning, da fifth day.',
  'Den God wen say, “Make da land bring out living tings, each one jalike dea own kine: animals fo raise, tings dat crawl, an wild animals, each one jalike its own kine.” An dass wat wen happen.',
  'God wen make da wild animals, each one jalike dea own kine, da animals fo raise, each one jalike dea own kine, an every creature dat crawl on da groun, each one jalike its own kine. An God wen see dat was good.',
  'Den God wen say, “Us go make people fo look jalike us, fo be like us. Let dem be in charge ova da fish in da ocean, da birds in da sky, da animals fo raise, all da earth, an every creature dat crawl on da earth.”',
  'So God wen make people fo look jalike him; fo look jalike God, he wen make dem; male an female he wen make dem.',
  'God wen bless dem an tell dem, “Make plenny babies an come plenny. Fill up da earth an make um come undah control. Be in charge ova da fish in da ocean, da birds in da sky an every living ting dat move on da earth.”',
  'Den God wen say, “Look! I wen give you every plant dat make seed all ova da earth, an every tree dat get fruit wit seed inside. Dey going be yoa food.',
  'An to every animal on da earth, every bird in da sky an every creature dat crawl on da earth — everyting dat get da breath of life inside — I give every green plant fo food.” An dass wat wen happen.',
  'God wen see everyting he wen make, an was real good. Had evening an had morning, da sixth day.',
];

/**
 * A paragraph of the combined chapter: a heading with its own text (no verses), or a run of verses.
 * `marker` is its USFM paragraph marker, as the editor's gutter shows it.
 */
export type DraftParagraph =
  | { marker: string; heading: string }
  | { marker: string; startVerse: number; endVerse: number };

/** The paragraphs of {@link DRAFT_GENESIS_1}, in order; together they hold every verse once. */
export const DRAFT_GENESIS_1_PARAGRAPHS: readonly DraftParagraph[] = [
  { marker: 's1', heading: 'God wen make everyting' },
  { marker: 'p', startVerse: 1, endVerse: 2 },
  { marker: 'p', startVerse: 3, endVerse: 5 },
  { marker: 'p', startVerse: 6, endVerse: 8 },
  { marker: 'p', startVerse: 9, endVerse: 13 },
  { marker: 'p', startVerse: 14, endVerse: 19 },
  { marker: 'p', startVerse: 20, endVerse: 23 },
  { marker: 'p', startVerse: 24, endVerse: 26 },
  { marker: 'q1', startVerse: 27, endVerse: 27 },
  { marker: 'p', startVerse: 28, endVerse: 31 },
];

/** The slips planted in {@link DRAFT_GENESIS_1}, by verse, with the exact text that is wrong. */
export const DRAFT_SLIPS = [
  { verse: 4, text: 'da da', kind: 'repeatedWord' },
  { verse: 6, text: 'watta from watta.', kind: 'unclosedQuote' },
  { verse: 11, text: 'god', kind: 'capitalization' },
  { verse: 14, text: 'years ,', kind: 'spaceBeforePunctuation' },
] as const;

/** "GEN 1:3" for a verse of the combined chapter. */
export function verseRef(verse: number, endVerse?: number): string {
  const range = endVerse && endVerse !== verse ? `${verse}-${endVerse}` : `${verse}`;
  return `${COMBINED_BOOK} ${COMBINED_CHAPTER}:${range}`;
}

/**
 * Verses in each chapter of Genesis (English versification), chapter 1 first. Only chapter 1 has
 * drafted text; the editor shows the others as verse numbers, as an undrafted chapter looks.
 */
export const GENESIS_VERSE_COUNTS: readonly number[] = [
  31, 25, 24, 26, 32, 22, 24, 22, 29, 32, 32, 20, 18, 24, 21, 16, 27, 33, 38, 18, 34, 24, 20, 67,
  34, 35, 46, 22, 35, 43, 55, 32, 20, 31, 29, 43, 36, 30, 23, 23, 57, 38, 34, 34, 28, 34, 31, 22,
  33, 26,
];

/** Verses in each chapter of Exodus (English versification), chapter 1 first. */
export const EXODUS_VERSE_COUNTS: readonly number[] = [
  22, 25, 22, 31, 23, 30, 25, 32, 35, 29, 10, 51, 22, 31, 27, 36, 16, 27, 25, 26, 36, 31, 33, 18,
  40, 37, 21, 43, 46, 38, 18, 35, 23, 35, 35, 38, 29, 31, 43, 38,
];

/**
 * The books the editor can show: Genesis, drafted in chapter 1 only, and Exodus, not drafted yet.
 * Undefined for any other book.
 */
export function bookInfo(
  book: string,
): { name: string; verseCounts: readonly number[] } | undefined {
  if (book === COMBINED_BOOK)
    return { name: COMBINED_BOOK_NAME, verseCounts: GENESIS_VERSE_COUNTS };
  if (book === 'EXO') return { name: 'Exodus', verseCounts: EXODUS_VERSE_COUNTS };
  return undefined;
}
