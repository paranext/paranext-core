/**
 * Sample history of the Genesis draft for the Version history bet: twelve versions over eight weeks
 * by three people, each a small edit to a few verses. Eight touch chapter 1 (or nothing); four
 * touch only later chapters, so the book's list is visibly longer than chapter 1's. The newest
 * version's chapter 1 is the draft as `combined-text.data.ts` has it; older versions are built back
 * from it.
 */
import { COMBINED_BOOK, DRAFT_GENESIS_1, GENESIS_VERSE_COUNTS } from '../combined-text.data';

/** The project's short name, as the window's project picker shows it. */
export const PROJECT_SHORT_NAME = 'HNF';

/** The person signed in (the sketch's Donna). */
export const ME = 'Donna';

/** Each team member's colour dot in the history list. */
export const PERSON_COLORS: Record<string, string> = {
  Donna: '#7c3aed',
  Grace: '#0d9488',
  Samuel: '#d97706',
};

export const TEAM = Object.keys(PERSON_COLORS);

/** "Today" in the sample, for the date filters. */
export const TODAY = '2026-12-12';

/** Genesis as a list of chapters, chapter 1 first; each chapter is its verses ('' = no text yet). */
export type BookText = readonly (readonly string[])[];

/** The project's books other than Genesis, by book code: chapter 1's verses. */
export type OtherBooks = Readonly<Record<string, readonly string[]>>;

/** Names of the other books the sample history has had. */
export const OTHER_BOOK_NAMES: Record<string, string> = { RUT: 'Ruth' };

const RUTH_1: readonly string[] = [
  'In the days when the judges led Israel, there was no food in the land. A man from Bethlehem in Judah went to live in Moab with his wife and his two sons.',
  'The man was Elimelech, his wife was Naomi, and his sons were Mahlon and Kilion.',
  'Then Elimelech died, and Naomi was left with her two sons.',
  'They married women from Moab, one named Orpah and the other Ruth.',
  'After about ten years both sons died too, and Naomi was alone.',
];

/** A verse of Genesis. */
export type VerseRef = { chapter: number; verse: number };

export type Version = {
  id: string;
  /** `YYYY-MM-DD HH:MM`. */
  time: string;
  user: string;
  /** A name saved with the version, such as "Draft 1". */
  name?: string;
  /**
   * The project's other books at this version, by book code (chapter 1's verses); absent = not in
   * the project.
   */
  otherBooks: OtherBooks;
  /** Genesis at this version. Only chapter 1 is drafted in full; a few later verses have text. */
  chapters: BookText;
};

/** The first draft's wording, where it differs from the current draft (by verse number). */
const FIRST_DRAFT: Record<number, string> = {
  2: 'The earth had no form and was empty, and darkness covered the deep water. The Spirit of God was moving over the water.',
  4: DRAFT_GENESIS_1[3].replace('the the', 'the'),
  6: `${DRAFT_GENESIS_1[5]}”`,
  8: DRAFT_GENESIS_1[7].replace('“sky.”', '“heaven.”'),
  11: 'Then God said, “Let the land produce vegetation: plants that make seed and trees that bear fruit with seed in it, each according to its kind.” And it was so.',
  12: DRAFT_GENESIS_1[11].replace('produced plants:', 'produced vegetation:'),
  14: DRAFT_GENESIS_1[13].replace('years ,', 'years,'),
  16: DRAFT_GENESIS_1[15].replace('made the two great', 'made two great'),
  20: DRAFT_GENESIS_1[19].replace('swarm with', 'be filled with'),
  26: DRAFT_GENESIS_1[25]
    .replace('make people in our image', 'make man in our image')
    .replace('Let them rule', 'Let him rule'),
  27: 'So God created man in his own image; in the image of God he created him; male and female he created them.',
  29: DRAFT_GENESIS_1[28].replace('“Look!', '“See!'),
  31: DRAFT_GENESIS_1[30].replace('God saw everything that', 'God saw all that'),
};

/** The current draft's wording of a verse of chapter 1. */
const now = (verse: number) => DRAFT_GENESIS_1[verse - 1];

/**
 * Each version as the edits it made to the one before, by `chapter:verse`, oldest first. Chapter 1
 * ends as the current draft; the later chapters' verses are sample text the versions carry.
 */
const HISTORY: readonly (Omit<Version, 'id' | 'chapters' | 'otherBooks'> & {
  edits: Record<string, string>;
  /** Other books this version added (with their text) or deleted. */
  addsBooks?: OtherBooks;
  deletesBooks?: readonly string[];
})[] = [
  { time: '2026-10-19 09:12', user: 'Donna', name: 'Genesis 1 first draft', edits: {} },
  {
    time: '2026-10-23 15:20',
    user: 'Samuel',
    edits: {
      '12:1':
        'The Lord said to Abram, “Leave your country, your relatives and your father’s family, and go to the land I will show you.',
      '12:2': 'I will make you into a great nation, and I will bless you.',
    },
  },
  {
    time: '2026-10-27 14:40',
    user: 'Grace',
    edits: {
      '1:2':
        'The earth was without shape and empty, and darkness was over the deep water. The Spirit of God was moving over the water.',
      '1:26': now(26),
      '1:27': now(27),
    },
  },
  {
    time: '2026-10-30 11:25',
    user: 'Grace',
    name: 'Ruth 1 drafted',
    edits: {},
    addsBooks: { RUT: RUTH_1 },
  },
  {
    time: '2026-11-03 10:05',
    user: 'Samuel',
    edits: {
      '1:4': now(4),
      '1:16': now(16),
      '2:1': 'So the heavens and the earth were finished, and everything in them.',
      '2:2':
        'By the seventh day God had finished the work he had been doing, so on the seventh day he rested from all his work.',
      '2:3':
        'God blessed the seventh day and made it holy, because on it he rested from all his work of creating.',
    },
  },
  {
    time: '2026-11-06 13:45',
    user: 'Grace',
    edits: {
      '50:26':
        'So Joseph died at the age of a hundred and ten. They embalmed him and placed him in a coffin in Egypt.',
    },
  },
  { time: '2026-11-10 16:30', user: 'Grace', name: 'Team check, round 1', edits: {} },
  {
    time: '2026-11-18 11:02',
    user: 'Donna',
    edits: {
      '1:11': now(11),
      '1:12': now(12),
      '2:2':
        'By the seventh day God had finished his work, so on the seventh day he rested from all the work he had done.',
    },
  },
  {
    time: '2026-11-21 10:40',
    user: 'Samuel',
    edits: {
      '2:5':
        'No bush of the field had yet appeared on the earth, and no plant had yet sprouted, because the Lord God had not sent rain.',
      '2:7':
        'Then the Lord God formed the man from the dust of the ground and breathed the breath of life into his nose, and the man became a living being.',
    },
  },
  {
    time: '2026-11-25 09:30',
    user: 'Grace',
    name: 'Before the consultant check',
    edits: { '1:14': now(14), '1:20': now(20) },
  },
  {
    time: '2026-12-02 15:45',
    user: 'Samuel',
    edits: {
      '1:6': now(6),
      '1:8': now(8),
      '2:3':
        'Then God blessed the seventh day and made it holy, because on that day he rested from all the work he had done in creation.',
      '3:1': 'Now the snake was more clever than any of the wild animals the Lord God had made.',
    },
  },
  {
    time: '2026-12-05 14:15',
    user: 'Grace',
    edits: {
      '12:1':
        'The Lord said to Abram, “Leave your country, your relatives and your father’s household, and go to the land I will show you.',
      '3:2': 'The woman said to the snake, “We may eat fruit from the trees in the garden.',
    },
  },
  {
    time: '2026-12-07 16:05',
    user: 'Samuel',
    name: 'Ruth moved to its own project',
    edits: {},
    deletesBooks: ['RUT'],
  },
  {
    time: '2026-12-09 10:10',
    user: 'Donna',
    edits: {
      '1:2': now(2),
      '1:29': now(29),
      '1:31': now(31),
      '2:4': 'This is the account of the heavens and the earth when they were created.',
    },
  },
];

/** The sample history, oldest first; the last version's chapter 1 is the current draft. */
export function buildHistory(): Version[] {
  let chapters: BookText = GENESIS_VERSE_COUNTS.map((count, chapterIndex) =>
    chapterIndex === 0
      ? DRAFT_GENESIS_1.map((text, index) => FIRST_DRAFT[index + 1] ?? text)
      : new Array<string>(count).fill(''),
  );
  let otherBooks: OtherBooks = {};
  return HISTORY.map(({ edits, addsBooks, deletesBooks, ...rest }, index) => {
    chapters = chapters.map((verses, chapterIndex) =>
      verses.map((text, verseIndex) => edits[`${chapterIndex + 1}:${verseIndex + 1}`] ?? text),
    );
    otherBooks = Object.fromEntries(
      Object.entries({ ...otherBooks, ...addsBooks }).filter(
        ([book]) => !deletesBooks?.includes(book),
      ),
    );
    return { ...rest, id: `v${index + 1}`, chapters, otherBooks };
  });
}

// #region Dates

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "9 Dec 2026, 10:10". */
export function formatWhen(time: string): string {
  return `${Number(time.slice(8, 10))} ${MONTHS[Number(time.slice(5, 7)) - 1]} ${time.slice(0, 4)}, ${time.slice(11, 16)}`;
}

/** "9 Dec, 10:10": {@link formatWhen} without the year. */
export function formatWhenShort(time: string): string {
  return formatWhen(time).replace(/ \d{4}/, '');
}

/** `YYYY-MM-DD` some days before or after another. */
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Now as a version time, on the sample's {@link TODAY}. */
export function stampNow(): string {
  const date = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${TODAY} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// #endregion

// #region Changes and word diffs

/** The verses whose text differs between two copies of Genesis, in book order. */
export function changedRefs(before: BookText, after: BookText): VerseRef[] {
  const refs: VerseRef[] = [];
  const chapterCount = Math.max(before.length, after.length);
  for (let chapterIndex = 0; chapterIndex < chapterCount; chapterIndex += 1) {
    const left = before[chapterIndex] ?? [];
    const right = after[chapterIndex] ?? [];
    const verseCount = Math.max(left.length, right.length);
    for (let verseIndex = 0; verseIndex < verseCount; verseIndex += 1)
      if ((left[verseIndex] ?? '') !== (right[verseIndex] ?? ''))
        refs.push({ chapter: chapterIndex + 1, verse: verseIndex + 1 });
  }
  return refs;
}

/** The verses a version changed from the one before; the first version changed none. */
export function changesOf(versions: readonly Version[], version: Version): VerseRef[] {
  const index = versions.indexOf(version);
  return index > 0 ? changedRefs(versions[index - 1].chapters, version.chapters) : [];
}

export type BookChange = { book: string; kind: 'added' | 'edited' | 'deleted' };

/** How the project's other books differ between two states, by book code. */
export function otherBookChanges(before: OtherBooks, after: OtherBooks): BookChange[] {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .sort()
    .flatMap((book): BookChange[] => {
      const left = before[book];
      const right = after[book];
      if (!left && right) return [{ book, kind: 'added' }];
      if (left && !right) return [{ book, kind: 'deleted' }];
      if (left && right && left.join('\n') !== right.join('\n')) return [{ book, kind: 'edited' }];
      return [];
    });
}

/** The other books a version added, edited or deleted; the first version changed none. */
export function bookChangesOf(versions: readonly Version[], version: Version): BookChange[] {
  const index = versions.indexOf(version);
  return index > 0 ? otherBookChanges(versions[index - 1].otherBooks, version.otherBooks) : [];
}

export function isSameRef(a: VerseRef, b: VerseRef) {
  return a.chapter === b.chapter && a.verse === b.verse;
}

export function textAt(book: BookText, ref: VerseRef): string {
  return book[ref.chapter - 1]?.[ref.verse - 1] ?? '';
}

/** A copy of Genesis with some verses replaced. */
export function withVerses(book: BookText, replacements: readonly (VerseRef & { text: string })[]) {
  return book.map((verses, chapterIndex) =>
    verses.map(
      (text, verseIndex) =>
        replacements.find(
          (replacement) =>
            replacement.chapter === chapterIndex + 1 && replacement.verse === verseIndex + 1,
        )?.text ?? text,
    ),
  );
}

/** Changed verses grouped by chapter, chapters in order. */
export function byChapter(refs: readonly VerseRef[]): { chapter: number; verses: number[] }[] {
  const groups: { chapter: number; verses: number[] }[] = [];
  refs.forEach((ref) => {
    const last = groups[groups.length - 1];
    if (last && last.chapter === ref.chapter) last.verses.push(ref.verse);
    else groups.push({ chapter: ref.chapter, verses: [ref.verse] });
  });
  return groups;
}

/** "GEN 2:3". */
export function bookRef(ref: VerseRef): string {
  return `${COMBINED_BOOK} ${ref.chapter}:${ref.verse}`;
}

type Token = { word: string; hasSpaceBefore: boolean; isChanged: boolean };

function tokens(text: string): Token[] {
  return [...text.matchAll(/(\s*)([\p{L}\p{N}’'-]+|[^\s\p{L}\p{N}])/gu)].map((match) => ({
    word: match[2],
    hasSpaceBefore: match[1].length > 0,
    isChanged: false,
  }));
}

/** Marks the words that differ between two texts (longest common subsequence of words). */
function wordDiff(before: string, after: string) {
  const left = tokens(before);
  const right = tokens(after);
  const lengths = Array.from({ length: left.length + 1 }, () =>
    new Array<number>(right.length + 1).fill(0),
  );
  for (let i = left.length - 1; i >= 0; i -= 1)
    for (let j = right.length - 1; j >= 0; j -= 1)
      lengths[i][j] =
        left[i].word === right[j].word
          ? lengths[i + 1][j + 1] + 1
          : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i].word === right[j].word) {
      i += 1;
      j += 1;
    } else if (j >= right.length || (i < left.length && lengths[i + 1][j] >= lengths[i][j + 1])) {
      left[i].isChanged = true;
      i += 1;
    } else {
      right[j].isChanged = true;
      j += 1;
    }
  }
  return { left, right };
}

export type SegmentKind = 'same' | 'removed' | 'added';
export type Segment = { text: string; kind: SegmentKind };

function pushSegment(segments: Segment[], text: string, kind: SegmentKind) {
  const last = segments[segments.length - 1];
  if (last && last.kind === kind) last.text += text;
  else segments.push({ text, kind });
}

/** Keeps the spaces around a removed or added run outside its mark. */
function trimMarks(segments: Segment[]): Segment[] {
  return segments.flatMap((segment) => {
    if (segment.kind === 'same') return [segment];
    const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(segment.text);
    if (!match) return [segment];
    const parts: Segment[] = [
      { text: match[1], kind: 'same' },
      { text: match[2], kind: segment.kind },
      { text: match[3], kind: 'same' },
    ];
    return parts.filter((part) => part.text);
  });
}

/** One verse as a single line: removed words then added words, in reading order. */
export function inlineDiff(before: string, after: string): Segment[] {
  if (before === after) return [{ text: after, kind: 'same' }];
  if (!before) return [{ text: after, kind: 'added' }];
  if (!after) return [{ text: before, kind: 'removed' }];
  const { left, right } = wordDiff(before, after);
  const segments: Segment[] = [];
  let i = 0;
  let j = 0;
  const spaced = (token: Token) =>
    `${token.hasSpaceBefore && segments.length > 0 ? ' ' : ''}${token.word}`;
  while (i < left.length || j < right.length) {
    if (i < left.length && left[i].isChanged) {
      pushSegment(segments, spaced(left[i]), 'removed');
      i += 1;
    } else if (j < right.length && right[j].isChanged) {
      pushSegment(segments, spaced(right[j]), 'added');
      j += 1;
    } else if (i < left.length) {
      pushSegment(segments, spaced(left[i]), 'same');
      i += 1;
      j += 1;
    } else j += 1;
  }
  return trimMarks(segments);
}

/** Each side of a verse on its own: the words only that side has are marked. */
export function sideBySideDiff(before: string, after: string) {
  const { left, right } = wordDiff(before, after);
  const toSegments = (side: Token[], kind: SegmentKind) => {
    const segments: Segment[] = [];
    side.forEach((token, index) =>
      pushSegment(
        segments,
        `${token.hasSpaceBefore && index > 0 ? ' ' : ''}${token.word}`,
        token.isChanged ? kind : 'same',
      ),
    );
    return trimMarks(segments);
  };
  return { before: toSegments(left, 'removed'), after: toSegments(right, 'added') };
}

// #endregion
