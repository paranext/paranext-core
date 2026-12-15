/**
 * The project text every combined-design bet works on: a plain-English draft of Genesis 1, the
 * chapter the Simple window's project editor shows.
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
  'In the beginning God created the heavens and the earth.',
  'The earth was without shape and empty, and darkness was over the surface of the deep water. The Spirit of God was moving over the surface of the water.',
  'Then God said, “Let there be light.” And there was light.',
  'God saw that the light was good, and he separated the light from the the darkness.',
  'God called the light “day,” and the darkness he called “night.” There was evening and there was morning, the first day.',
  'Then God said, “Let there be a dome in the middle of the waters to separate water from water.',
  'So God made the dome and separated the water under the dome from the water above it. And it was so.',
  'God called the dome “sky.” There was evening and there was morning, the second day.',
  'Then God said, “Let the water under the sky be gathered into one place, and let dry ground appear.” And it was so.',
  'God called the dry ground “land,” and the gathered waters he called “seas.” And God saw that it was good.',
  'Then god said, “Let the land produce plants: plants that make seed and trees that bear fruit with seed in it, each according to its kind.” And it was so.',
  'The land produced plants: plants making seed according to their kinds and trees bearing fruit with seed in it according to their kinds. And God saw that it was good.',
  'There was evening and there was morning, the third day.',
  'Then God said, “Let there be lights in the dome of the sky to separate the day from the night. Let them be signs to mark seasons, days and years ,',
  'and let them be lights in the dome of the sky to give light on the earth.” And it was so.',
  'God made the two great lights — the greater light to rule the day and the lesser light to rule the night. He also made the stars.',
  'God put them in the dome of the sky to give light on the earth,',
  'to rule over the day and over the night, and to separate the light from the darkness. And God saw that it was good.',
  'There was evening and there was morning, the fourth day.',
  'Then God said, “Let the waters swarm with living creatures, and let birds fly above the earth across the dome of the sky.”',
  'So God created the great sea creatures and every living thing that moves in the water, according to their kinds, and every bird with wings according to its kind. And God saw that it was good.',
  'God blessed them and said, “Be fruitful and multiply and fill the water in the seas, and let the birds multiply on the earth.”',
  'There was evening and there was morning, the fifth day.',
  'Then God said, “Let the land bring out living creatures according to their kinds: livestock, creeping things and wild animals, each according to its kind.” And it was so.',
  'God made the wild animals according to their kinds, the livestock according to their kinds, and every creature that creeps on the ground according to its kind. And God saw that it was good.',
  'Then God said, “Let us make people in our image, to be like us. Let them rule over the fish of the sea, the birds of the sky, the livestock, all the earth, and every creature that creeps on the earth.”',
  'So God created people in his own image; in the image of God he created them; male and female he created them.',
  'God blessed them and said to them, “Be fruitful and multiply. Fill the earth and bring it under control. Rule over the fish of the sea, the birds of the sky and every living thing that moves on the earth.”',
  'Then God said, “Look! I have given you every plant that makes seed on the face of all the earth, and every tree that has fruit with seed in it. They will be your food.',
  'And to every animal of the earth, every bird of the sky and every creature that creeps on the earth — everything that has the breath of life in it — I give every green plant for food.” And it was so.',
  'God saw everything that he had made, and it was very good. There was evening and there was morning, the sixth day.',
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
  { marker: 's1', heading: 'The creation of the world' },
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
  { verse: 4, text: 'the the', kind: 'repeatedWord' },
  { verse: 6, text: 'water from water.', kind: 'unclosedQuote' },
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
