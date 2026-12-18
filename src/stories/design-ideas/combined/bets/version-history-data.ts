/**
 * Sample history of the Genesis draft for the Version history bet: fifteen versions over eight
 * weeks by three people. Most are small edits to a few verses; one key-term check changes the word
 * for God in every verse that has it, across chapters, for a large diff. Some versions touch only
 * later chapters or another book, so the book's and the project's lists are longer than chapter
 * 1's. The newest version's chapter 1 is the draft as `combined-text.data.ts` has it; older
 * versions are built back from it.
 */
import {
  bookInfo,
  COMBINED_BOOK,
  DRAFT_GENESIS_1,
  GENESIS_VERSE_COUNTS,
  otherDraftedChapter,
  COMBINED_PROJECT_SHORT_NAME,
} from '../combined-text.data';

/** The project's short name, as the window's project picker shows it. */
export const PROJECT_SHORT_NAME = COMBINED_PROJECT_SHORT_NAME;

/** Each team member's colour dot in the history list. */
export const PERSON_COLORS: Record<string, string> = {
  Donna: '#7c3aed',
  Grace: '#0d9488',
  Saroj: '#d97706',
};

export const TEAM = Object.keys(PERSON_COLORS);

/** "Today" in the sample, for the date filters. */
export const TODAY = '2026-12-12';

/** A book as a list of chapters, chapter 1 first; each chapter is its verses ('' = no text yet). */
export type BookText = readonly (readonly string[])[];

/** The project's books other than Genesis, by book code: chapter 1's verses. */
export type OtherBooks = Readonly<Record<string, readonly string[]>>;

/** Names of the other books the sample history has had. */
export const OTHER_BOOK_NAMES: Record<string, string> = { RUT: 'Ruth' };

const RUTH_1: readonly string[] = [
  'Da time wen da judges was leading Israel, neva had food in da land. One guy from Betlehem in Judah wen go live in Moab wit his wife an his two boys.',
  'Da guy was Elimelech, his wife was Naomi, an his boys was Mahlon an Kilion.',
  'Den Elimelech wen mahke, an Naomi was left wit her two boys.',
  'Dey wen marry wahines from Moab, one name Orpah an da odda one Ruth.',
  'Bout ten years afta dat, both boys wen mahke too, an Naomi was all by herself.',
];

/** A verse of the book the history is of. */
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
  2: 'Da earth neva get shape an was empty, an dark wen cova da deep watta. God’s Spirit was moving ova da watta.',
  4: DRAFT_GENESIS_1[3].replace('da da', 'da'),
  6: `${DRAFT_GENESIS_1[5]}”`,
  8: DRAFT_GENESIS_1[7].replace('“sky.”', '“heaven.”'),
  11: 'Den God wen say, “Make da land grow green stuffs: plants dat make seed an trees dat get fruit wit seed inside, each one jalike its own kine.” An dass wat wen happen.',
  12: DRAFT_GENESIS_1[11].replace('wen grow plants:', 'wen grow green stuffs:'),
  14: DRAFT_GENESIS_1[13].replace('years ,', 'years,'),
  16: DRAFT_GENESIS_1[15].replace('wen make da two big', 'wen make two big'),
  20: DRAFT_GENESIS_1[19].replace('come full wit', 'get plenny'),
  26: DRAFT_GENESIS_1[25]
    .replace('Us go make people', 'Us go make man')
    .replace('Let dem be in charge', 'Let him be in charge'),
  27: 'So God wen make man fo look jalike him; fo look jalike God, he wen make him; male an female he wen make dem.',
  29: DRAFT_GENESIS_1[28].replace('“Look!', '“See!'),
  31: DRAFT_GENESIS_1[30].replace('God wen see everyting', 'God wen see all da tings'),
};

/** The word for God in the draft, and the one the team used before its key-term check. */
const KEY_TERM_NOW = 'God';
const KEY_TERM_BEFORE = 'Akua';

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
  /**
   * The key-term check: every verse with the older word for God gets the draft's. Text written
   * before it uses the older word.
   */
  isKeyTermCheck?: boolean;
  deletesBooks?: readonly string[];
})[] = [
  { time: '2026-10-19 09:12', user: 'Donna', name: 'Genesis 1 first draft', edits: {} },
  {
    time: '2026-10-23 15:20',
    user: 'Saroj',
    edits: {
      '12:1':
        'Da Lord wen tell Abram, “Go leave yoa country, yoa ohana an yoa fadda’s family, an go da land I going show you.',
      '12:2': 'I going make you one big nation, an I going bless you.',
    },
  },
  {
    time: '2026-10-27 14:40',
    user: 'Grace',
    edits: {
      '1:2':
        'Da earth neva get shape an was empty, an was dark ova da deep watta. God’s Spirit was moving ova da watta.',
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
    user: 'Saroj',
    edits: {
      '1:4': now(4),
      '1:16': now(16),
      '2:1': 'So da heavens an da earth wen pau, an everyting inside dem.',
      '2:2':
        'By da seventh day God wen pau da work he was doing, so on da seventh day he wen rest from all his work.',
      '2:3':
        'God wen bless da seventh day an make um holy, cuz dat day he wen rest from all his work of making everyting.',
    },
  },
  {
    time: '2026-11-06 13:45',
    user: 'Grace',
    edits: {
      '50:26':
        'So Joseph wen mahke wen he was one hundred an ten years old. Dey wen put da special oil on him an put him in one coffin in Egypt.',
    },
  },
  { time: '2026-11-10 16:30', user: 'Grace', name: 'Team check, round 1', edits: {} },
  {
    time: '2026-11-14 10:20',
    user: 'Grace',
    name: 'Key term check: God',
    edits: {},
    isKeyTermCheck: true,
  },
  {
    time: '2026-11-18 11:02',
    user: 'Donna',
    edits: {
      '1:11': now(11),
      '1:12': now(12),
      '2:2':
        'By da seventh day God wen pau his work, so on da seventh day he wen rest from all da work he wen do.',
    },
  },
  {
    time: '2026-11-21 10:40',
    user: 'Saroj',
    edits: {
      '2:5':
        'Neva had bushes in da field on da earth yet, an no plants wen come up yet, cuz da Lord God neva send rain yet.',
      '2:7':
        'Den da Lord God wen make da man from da dirt on da groun an wen blow da breath of life inside his nose, an da man wen come alive.',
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
    user: 'Saroj',
    edits: {
      '1:6': now(6),
      '1:8': now(8),
      '2:3':
        'Den God wen bless da seventh day an make um holy, cuz on dat day he wen rest from all da work he wen do fo make everyting.',
      '3:1': 'Da snake was mo akamai den all da wild animals da Lord God wen make.',
    },
  },
  {
    time: '2026-12-05 14:15',
    user: 'Grace',
    edits: {
      '12:1':
        'Da Lord wen tell Abram, “Go leave yoa country, yoa ohana an yoa fadda’s house, an go da land I going show you.',
      '3:2': 'Da wahine wen tell da snake, “We can eat fruit from da trees in da garden.',
    },
  },
  {
    time: '2026-12-07 16:05',
    user: 'Saroj',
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
      '2:4': 'Dis da story of da heavens an da earth, wen dey wen get made.',
    },
  },
];

/** The sample history, oldest first; the last version's chapter 1 is the current draft. */
function buildHistory(): Version[] {
  let chapters: BookText = GENESIS_VERSE_COUNTS.map((count, chapterIndex) =>
    chapterIndex === 0
      ? DRAFT_GENESIS_1.map((text, index) => FIRST_DRAFT[index + 1] ?? text)
      : new Array<string>(count).fill(''),
  );
  const checkIndex = HISTORY.findIndex((entry) => entry.isKeyTermCheck);
  /** The wording before the key-term check. */
  const older = (text: string) => text.replaceAll(KEY_TERM_NOW, KEY_TERM_BEFORE);
  chapters = chapters.map((verses) => verses.map(older));
  let otherBooks: OtherBooks = {};
  return HISTORY.map(({ edits, addsBooks, deletesBooks, isKeyTermCheck, ...rest }, index) => {
    chapters = chapters.map((verses, chapterIndex) =>
      verses.map((text, verseIndex) => {
        const edit = edits[`${chapterIndex + 1}:${verseIndex + 1}`];
        if (edit !== undefined) return index < checkIndex ? older(edit) : edit;
        return isKeyTermCheck ? text.replaceAll(KEY_TERM_BEFORE, KEY_TERM_NOW) : text;
      }),
    );
    otherBooks = Object.fromEntries(
      Object.entries({ ...otherBooks, ...addsBooks }).filter(
        ([book]) => !deletesBooks?.includes(book),
      ),
    );
    return { ...rest, id: `v${index + 1}`, chapters, otherBooks };
  });
}

/** A drafted book's history: each version as the verses of chapter 1 it set, oldest first. */
type ChapterHistory = {
  /** Chapter 1's first draft, where it differs from the current draft (by verse number). */
  firstDraft: Record<number, string>;
  entries: readonly (Omit<Version, 'id' | 'chapters' | 'otherBooks'> & {
    edits: Record<number, string>;
  })[];
};

const EXODUS_1 = otherDraftedChapter('EXO', 1)?.verses ?? [];
const JOHN_1 = otherDraftedChapter('JHN', 1)?.verses ?? [];

/**
 * Exodus 1 and John 1's sample histories: a first draft and a few edits by the team, ending at the
 * draft `combined-text.data.ts` has. Saroj, the translator signed in, is not assigned these books,
 * so the versions are by the others.
 */
const OTHER_BOOK_HISTORIES: Readonly<Record<string, ChapterHistory>> = {
  EXO: {
    firstDraft: {
      7: 'But Israel kids wen get plenny babies. Dey wen come plenny an real strong, so da land wen come full wit dem.',
      11: 'So dey wen put bosses ova dem fo make dem work hard. Dey wen build storage towns fo Pharaoh: Pithom an Rameses.',
      15: 'Den da king of Egypt wen talk to da Hebrew midwife ladies. One was name Shiphrah, da odda one Puah.',
      17: 'But da midwife ladies wen respeck God. Dey neva do wat da king wen tell dem; dey wen let da baby boys live.',
      19: 'Da midwife ladies wen tell Pharaoh, “Da Hebrew ladies not jalike da Egypt ladies. Dey strong, an dey have da baby befo da midwife come.”',
      22: 'Den Pharaoh wen tell all his peopo, “Every boy dat get born, throw him in da river. But every girl, let her live.”',
    },
    entries: [
      { time: '2026-11-02 09:40', user: 'Grace', name: 'Exodus 1 first draft', edits: {} },
      { time: '2026-11-12 14:05', user: 'Donna', edits: { 7: EXODUS_1[6], 11: EXODUS_1[10] } },
      {
        time: '2026-11-24 10:15',
        user: 'Grace',
        name: 'Baby-helper ladies',
        edits: {
          15: EXODUS_1[14],
          17: EXODUS_1[16],
          19: 'Da baby-helper ladies wen tell Pharaoh, “Da Hebrew ladies not jalike da Egypt ladies. Dey strong, an dey have da baby befo da midwife come.”',
        },
      },
      { time: '2026-12-08 16:20', user: 'Donna', edits: { 19: EXODUS_1[18], 22: EXODUS_1[21] } },
    ],
  },
  JHN: {
    firstDraft: {
      5: 'Da light stay shining in da dark, an da dark no can win ova um.',
      9: 'Da true light, da one dat give light to everybody, was coming inside da world.',
      14: 'Da Word wen come one real person an wen live wit us. We wen see how awesome he stay, jalike da only Son from da Fadda, full of grace an full of da trut.',
      17: 'God wen give da Law thru Moses, but da grace an da trut wen come thru Jesus Christ.',
      29: JOHN_1[28]?.replace('God’s Lamb', 'da Lamb of God') ?? '',
    },
    entries: [
      { time: '2026-10-28 11:00', user: 'Donna', name: 'John 1 first draft', edits: {} },
      { time: '2026-11-09 15:30', user: 'Grace', edits: { 5: JOHN_1[4], 9: JOHN_1[8] } },
      {
        time: '2026-11-20 09:50',
        user: 'Donna',
        name: 'Key terms: grace, law',
        edits: {
          14: JOHN_1[13],
          17: JOHN_1[16],
        },
      },
      { time: '2026-12-03 13:25', user: 'Grace', edits: { 29: JOHN_1[28] ?? '' } },
    ],
  },
};

/** A version's id: Genesis's are `v1`, `v2` …; another book's carry its code, as `exo-v1`. */
export function versionIdOf(book: string, number: number): string {
  return book === COMBINED_BOOK ? `v${number}` : `${book.toLowerCase()}-v${number}`;
}

/** A book's name, as "Exodus", for the books the editor shows and the other books of the sample. */
export function bookNameOf(book: string): string {
  return bookInfo(book)?.name ?? OTHER_BOOK_NAMES[book] ?? book;
}

/**
 * A book's sample history, oldest first: Genesis's from {@link buildHistory}, Exodus's and John's
 * from their own few versions; any other book has one version, as it is now.
 */
export function buildBookHistory(book: string): Version[] {
  if (book === COMBINED_BOOK) return buildHistory();
  const verseCounts = bookInfo(book)?.verseCounts ?? [];
  const draft = otherDraftedChapter(book, 1)?.verses ?? [];
  const history = OTHER_BOOK_HISTORIES[book];
  let chapter1 = draft.map((text, index) => history?.firstDraft[index + 1] ?? text);
  const later = verseCounts.slice(1).map((count) => new Array<string>(count).fill(''));
  const entries = history?.entries ?? [{ time: `${TODAY} 09:00`, user: 'Donna', edits: {} }];
  return entries.map(({ edits, ...rest }, index) => {
    chapter1 = chapter1.map((text, verseIndex) => edits[verseIndex + 1] ?? text);
    return {
      ...rest,
      id: versionIdOf(book, index + 1),
      chapters: [chapter1, ...later],
      otherBooks: {},
    };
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

/**
 * The verses a version changed that still read as it left them, so undoing its change can bring
 * back their earlier text without overwriting a later edit; the others were changed again since.
 */
export function undoableChanges(
  versions: readonly Version[],
  version: Version,
  current: BookText,
): { undoable: VerseRef[]; editedAgain: VerseRef[] } {
  const changed = changesOf(versions, version);
  const undoable = changed.filter((ref) => textAt(current, ref) === textAt(version.chapters, ref));
  return { undoable, editedAgain: changed.filter((ref) => !undoable.includes(ref)) };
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

/** "GEN 2:3"; `book` is Genesis unless given. */
export function bookRef(ref: VerseRef, book = COMBINED_BOOK): string {
  return `${book} ${ref.chapter}:${ref.verse}`;
}

type Token = { word: string; hasSpaceBefore: boolean; isChanged: boolean };

function tokens(text: string): Token[] {
  return [...text.matchAll(/(\s*)([\p{L}\p{N}’'-]+|[^\s\p{L}\p{N}])/gu)].map((match) => ({
    word: match[2],
    hasSpaceBefore: match[1].length > 0,
    isChanged: false,
  }));
}

/**
 * Whether two tokens read the same: the same word with the same spacing before it. A change in
 * spacing alone (such as "years," becoming "years ,") is still a change, so it is marked and the
 * verse it is in shows as changed, as every count of the changes has it.
 */
function isSameToken(left: Token, right: Token): boolean {
  return left.word === right.word && left.hasSpaceBefore === right.hasSpaceBefore;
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
      lengths[i][j] = isSameToken(left[i], right[j])
        ? lengths[i + 1][j + 1] + 1
        : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && isSameToken(left[i], right[j])) {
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
