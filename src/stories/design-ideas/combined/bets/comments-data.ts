/**
 * The Comments bet's sample project comments and the pure rules around them: which threads the
 * Comments list shows for its filters, what is waiting for the user, and the state of a conflict
 * comment. Comments are Paratext 9's project notes; the sample threads sit on the Genesis 1 draft
 * the combined window edits, and a few on Genesis 2, which has no draft yet.
 *
 * The user is Saroj, a Translator on the project.
 */
import type { DesignOption } from '../combined-design-options';
import type { EditorLocation } from '../combined-editor.context';
import { COMBINED_BOOK, COMBINED_PROJECT_SHORT_NAME, DRAFT_GENESIS_1 } from '../combined-text.data';

export type TagIconName =
  | 'flag'
  | 'discuss'
  | 'circle'
  | 'lock'
  | 'rectangle'
  | 'square'
  | 'exclamation'
  | 'triangleDown'
  | 'question'
  | 'diamond'
  | 'asterisk'
  | 'star'
  | 'tag'
  | 'recycle'
  | 'conflict';

/**
 * A comment tag: its icon and colour (red: should be resolved; purple: can stay open), what it is
 * for, and whether only a comment's creator may resolve it.
 */
export type CommentTag = {
  id: number;
  name: string;
  icon: TagIconName;
  color: 'red' | 'purple';
  description: string;
  restricted: boolean;
  /** Text a new comment with this tag starts with. */
  template: string;
};

/**
 * The versions a verse-text conflict offers: A is the change Paratext kept automatically, B the
 * other, Combine both when they don't overlap.
 */
export type ConflictChoice = 'A' | 'B' | 'Combine';

export type ConflictHistoryEntry =
  | { type: 'auto' }
  | { type: 'decided'; choice: ConflictChoice; who: string; date: string };

export type ThreadComment = {
  id: string;
  user: string;
  date: string;
  contents: string;
  /** The text with its bold and italic runs, when it was written with them. */
  rich?: readonly RichRun[];
  /** The language the comment is written in, when it is not the project's interface language. */
  language?: string;
  /** When its author last changed its text. */
  editedDate?: string;
  assignedUser?: string;
  tagAdded?: number;
  status?: 'Todo' | 'Resolved';
};

/** A stretch of a comment's text with one formatting. */
export type RichRun = { text: string; isBold?: boolean; isItalic?: boolean };

export type ConflictDetails = {
  /** 'other': Paratext merged it itself (a duplicate verse number and the like); nothing to decide. */
  kind: 'verseText' | 'other';
  /** The verse before either change; the changes are shown as differences from it. */
  base?: string;
  a: string;
  b: string;
  /** Only when the two changes don't overlap. */
  combine?: string;
  /** Why Paratext merged an 'other' conflict itself. */
  reason?: string;
  /** The choice in force; cleared when the choice is reopened. */
  decision?: { choice: ConflictChoice; who: string; date: string };
  /** The choice saved without resolving: the note opens with it picked. */
  savedChoice?: ConflictChoice;
  history: ConflictHistoryEntry[];
};

/** A comment thread, anchored to words of a verse (or to the verse, for a conflict). */
export type Thread = {
  id: string;
  chapter: number;
  verse: number;
  selectedText: string;
  contextBefore: string;
  contextAfter: string;
  status: 'Todo' | 'Resolved';
  type: 'Normal' | 'Conflict';
  assignedUser: string;
  isRead: boolean;
  tagId: number;
  /** The verse when the thread was made; the anchored words' context was taken from it. */
  verseAtCreation?: string;
  conflict?: ConflictDetails;
  comments: ThreadComment[];
};

export const ME = 'Saroj';
/**
 * The author a conflict note shows: it is a shared record Send/Receive made, not a comment by
 * whoever merged the copies.
 */
export const SEND_RECEIVE = 'Send/Receive';
export const TEAM = 'Team';
export const PROJECT = COMBINED_PROJECT_SHORT_NAME;
const USERS = ['Anna', 'Daniel', 'Mei', ME];
/** Everyone a comment can be assigned to; the empty string is "unassigned". */
export const ASSIGNEES = [...USERS, TEAM, ''];

/** The standard set of comment tags, in the order they are offered. */
export const TAGS: readonly CommentTag[] = [
  {
    id: 1,
    name: 'To do',
    icon: 'flag',
    color: 'red',
    description: 'A team member specifies a task to be done or a question for the team to answer.',
    restricted: false,
    template: 'TASK: \nQ: ',
  },
  {
    id: 3,
    name: 'To discuss',
    icon: 'discuss',
    color: 'red',
    description:
      'An issue that can only be resolved after the team has discussed it; the decision may affect other verses too.',
    restricted: false,
    template: 'SUMMARY: \nAFFECTS: ',
  },
  {
    id: 4,
    name: 'Small issue',
    icon: 'circle',
    color: 'red',
    description: 'A small problem to be fixed.',
    restricted: false,
    template: 'PUNCTUATION: \nMARKUP: ',
  },
  {
    id: 5,
    name: 'Permanent note',
    icon: 'lock',
    color: 'purple',
    description:
      'Important information, such as a difficult choice between translation options. Read before suggesting changes; typically not resolved.',
    restricted: false,
    template: 'DECISION: \nRATIONALE: ',
  },
  {
    id: 2,
    name: 'For consultant',
    icon: 'rectangle',
    color: 'purple',
    description:
      'Information for the consultant (such as a back translation of an idiom), or a question for them.',
    restricted: false,
    template: 'BACK TRANSLATION: \nQ: ',
  },
  {
    id: 6,
    name: 'Feedback from consultant',
    icon: 'square',
    color: 'red',
    description:
      'A consultant’s suggestion or question for the team to respond to; the consultant resolves it.',
    restricted: true,
    template: 'COMMENT: \nSUGGESTION: ',
  },
  {
    id: 7,
    name: 'Exegetical issue',
    icon: 'exclamation',
    color: 'red',
    description:
      'The translation seems to be based on a misunderstanding of the original text; the note’s creator resolves it.',
    restricted: true,
    template: 'COMMENT: \nSUGGESTION: ',
  },
  {
    id: 8,
    name: 'Community question',
    icon: 'triangleDown',
    color: 'red',
    description:
      'A question to ask the language community; replies are labelled with the respondent’s name.',
    restricted: false,
    template: 'Q: ',
  },
  {
    id: 9,
    name: 'Checking question',
    icon: 'question',
    color: 'purple',
    description: 'A comprehension question for a native speaker; responses are entered as replies.',
    restricted: false,
    template: 'Q: ',
  },
  {
    id: 10,
    name: 'Feedback from checking',
    icon: 'diamond',
    color: 'red',
    description: 'Comments or suggestions a native speaker volunteered during a checking session.',
    restricted: false,
    template: 'SUMMARY: \nCLEAR: \nUNCLEAR: ',
  },
  {
    id: 11,
    name: 'Discourse/naturalness issue',
    icon: 'asterisk',
    color: 'red',
    description: 'A possible problem with the structure or word choices.',
    restricted: false,
    template: 'CONNECTIVES: \nGRAMMAR: \nWORD CHOICE: ',
  },
  {
    id: 12,
    name: 'Good translation',
    icon: 'star',
    color: 'purple',
    description: 'A positive example of how to translate well into this language.',
    restricted: false,
    template: 'Good/interesting because: ',
  },
  {
    id: 13,
    name: 'Dialect issue',
    icon: 'tag',
    color: 'red',
    description: 'The translation is problematic for speakers of at least one dialect.',
    restricted: false,
    template:
      'SUMMARY: Selected text is not clear in all dialects.\nCLEAR IN: \nUNCLEAR IN: \nBECAUSE: ',
  },
  {
    id: 14,
    name: 'Back translation issue',
    icon: 'recycle',
    color: 'red',
    description: 'A possible issue with the back translation (inaccurate or out of sync).',
    restricted: false,
    template: '',
  },
  {
    id: 15,
    name: 'Use of Biblical term',
    icon: 'diamond',
    color: 'red',
    description:
      'A Biblical term is possibly missing or misused in this verse. To discuss the term itself, add a note in Biblical terms instead.',
    restricted: false,
    template: 'MISSING TERM: \nMISUSED TERM: ',
  },
];

/**
 * The tags the project administrator enabled for this project: the only ones a user picks from.
 * Users cannot add or change tags.
 */
export const PROJECT_ENABLED_TAG_IDS: readonly number[] = [1, 3, 4, 5, 2, 6, 7, 12, 13, 15];
export const PROJECT_TAGS: readonly CommentTag[] = TAGS.filter((tag) =>
  PROJECT_ENABLED_TAG_IDS.includes(tag.id),
);

/**
 * Whether `text` is more than the template `tagId`'s tag puts in an untouched box: unsaved work.
 * Without a tag, any text is.
 */
export function hasOwnText(text: string | undefined, tagId?: number) {
  const trimmed = text?.trim() ?? '';
  if (!trimmed) return false;
  return tagId === undefined || trimmed !== tagOf(tagId).template.trim();
}

const CONFLICT_TAG: CommentTag = {
  id: -1,
  name: 'Conflict',
  icon: 'conflict',
  color: 'red',
  description: 'Paratext could not merge two changes to the verse.',
  restricted: false,
  template: '',
};

export function tagOf(tagId: number): CommentTag {
  if (tagId === CONFLICT_TAG.id) return CONFLICT_TAG;
  return TAGS.find((tag) => tag.id === tagId) ?? TAGS[0];
}

export const assigneeLabel = (assignee: string) => {
  if (assignee === TEAM) return '(Team)';
  return assignee || '(Unassigned)';
};
export const creatorOf = (thread: Thread) => thread.comments[0]?.user ?? '';
export const shortDate = (iso: string) => iso.slice(0, 10);
export const refLabel = (chapter: number, verse: number) => `${COMBINED_BOOK} ${chapter}:${verse}`;
export const nowIso = () => new Date().toISOString().slice(0, 19);

let nextId = 1;
export function newId(prefix: string) {
  nextId += 1;
  return `${prefix}-${Date.now()}-${nextId}`;
}

/** A comment's creator, or any role for a tag that is not restricted, may resolve it. */
export function canResolve(thread: Thread) {
  return !tagOf(thread.tagId).restricted || creatorOf(thread) === ME;
}

/**
 * Why a thread's tag can't be changed, if it can't: a conflict has none, a restricted one is the
 * creator's.
 */
export function tagChangeReason(thread: Thread) {
  if (thread.type === 'Conflict') return 'A conflict comment’s tag can’t be changed.';
  if (!canResolve(thread))
    return `Only the comment’s creator can change the tag of a “${tagOf(thread.tagId).name}” comment.`;
  return undefined;
}

/** The languages a comment can be written in. */
export const LANGUAGES = ['English', 'Hunde'] as const;
export const DEFAULT_LANGUAGE = 'English';

/**
 * How changed words are shown in every diff: a comment's changes since it was made, a conflict's
 * versions.
 */
// #region anchors

/** Up to six words, or to the sentence's start, before the anchored words. */
function limitContextBefore(text: string) {
  if (!text) return '';
  let index = text.length - 1;
  let spaces = 0;
  while (index > 0) {
    const char = text[index];
    if ((char === '.' || char === '?') && index < text.length - 15) {
      index += 1;
      break;
    }
    if (char === ' ') {
      spaces += 1;
      if (spaces >= 6) break;
    }
    index -= 1;
  }
  return text.slice(index);
}

/** Up to six words, or to the sentence's end, after the anchored words. */
function limitContextAfter(text: string) {
  let index = 0;
  let spaces = 0;
  while (index < text.length) {
    const char = text[index];
    if ((char === '.' || char === '?') && index > 15) {
      index += 1;
      break;
    }
    if (char === ' ') {
      spaces += 1;
      if (spaces >= 6) break;
    }
    index += 1;
  }
  return text.slice(0, index);
}

export function contextAt(verseText: string, start: number, length: number) {
  return {
    contextBefore: limitContextBefore(verseText.slice(0, start)),
    contextAfter: limitContextAfter(verseText.slice(start + length)),
  };
}

function contextOf(verseText: string, selected: string) {
  const at = verseText.indexOf(selected);
  return at >= 0
    ? contextAt(verseText, at, selected.length)
    : { contextBefore: '', contextAfter: '' };
}

/** The word at a character offset, or the next word when the offset is between words. */
export function wordAt(text: string, at: number) {
  const isWord = (char: string | undefined) => !!char && /[\p{L}\p{M}\p{N}’'-]/u.test(char);
  let start = Math.min(at, text.length);
  let end = start;
  while (start > 0 && isWord(text[start - 1])) start -= 1;
  while (end < text.length && isWord(text[end])) end += 1;
  if (start === end) {
    while (end < text.length && !isWord(text[end])) end += 1;
    start = end;
    while (end < text.length && isWord(text[end])) end += 1;
  }
  return { start, end };
}

/** Where a thread's anchored words start in the verse's current text. */
export function anchorStart(verseText: string, thread: Thread) {
  if (!thread.selectedText) return 0;
  const withContext = verseText.indexOf(thread.contextBefore + thread.selectedText);
  if (thread.contextBefore && withContext >= 0) return withContext + thread.contextBefore.length;
  const plain = verseText.indexOf(thread.selectedText);
  return plain >= 0 ? plain : 0;
}

// #endregion

// #region sample threads

const verse = (number: number) => DRAFT_GENESIS_1[number - 1];

/** Anchored in a Genesis 1 verse as it was then: `original`, or the verse as drafted now. */
function anchored(number: number, selectedText: string, original = verse(number)) {
  return {
    chapter: 1,
    verse: number,
    selectedText,
    ...contextOf(original, selectedText),
    verseAtCreation: original,
  };
}

const UNANCHORED = { selectedText: '', contextBefore: '', contextAfter: '' };

export function sampleThreads(): Thread[] {
  return [
    {
      id: 't-deep',
      ...anchored(2, 'deep watta'),
      status: 'Todo',
      type: 'Normal',
      assignedUser: ME,
      isRead: false,
      tagId: 1,
      comments: [
        {
          id: 'c1',
          user: 'Anna',
          date: '2026-12-02T09:12:00',
          contents:
            'Is “deep watta” right here? Other books use “the deep” for this word. Please check and reply.',
          assignedUser: ME,
          tagAdded: 1,
        },
      ],
    },
    {
      id: 't-heavens',
      // The verse has changed since: it said "da land" when the comment was made.
      ...anchored(
        1,
        'heavens',
        'Da time wen everyting wen start, God wen make da heavens an da land.',
      ),
      status: 'Todo',
      type: 'Normal',
      assignedUser: 'Anna',
      isRead: true,
      tagId: 15,
      comments: [
        {
          id: 'c2',
          user: ME,
          date: '2026-11-28T14:05:00',
          contents:
            'MISUSED TERM: “heavens”. Should this be “sky”? Our key terms list says “heavens” only for God’s dwelling.',
          assignedUser: 'Anna',
          tagAdded: 15,
        },
      ],
    },
    {
      id: 't-separate',
      ...anchored(4, 'wen separate'),
      status: 'Todo',
      type: 'Normal',
      assignedUser: TEAM,
      isRead: true,
      tagId: 5,
      comments: [
        {
          id: 'c3',
          user: 'Daniel',
          date: '2026-11-20T10:30:00',
          contents: 'I changed “wen divide” to “wen separate”. Does this read naturally?',
          assignedUser: TEAM,
          tagAdded: 5,
        },
        {
          id: 'c4',
          user: 'Mei',
          date: '2026-11-21T08:44:00',
          contents: 'It reads well. See the style guide at https://example.org/style-guide.',
        },
        {
          id: 'c5',
          user: 'Anna',
          date: '2026-11-25T16:02:00',
          contents: 'Agreed. Let us use the same word in 1:6 and 1:7.',
        },
        {
          id: 'c6',
          user: ME,
          date: '2026-12-01T11:20:00',
          contents: 'I will check 1:6 and 1:7 next week.',
        },
      ],
    },
    {
      id: 't-called',
      ...anchored(5, 'wen call'),
      status: 'Resolved',
      type: 'Normal',
      assignedUser: '',
      isRead: true,
      tagId: 1,
      comments: [
        {
          id: 'c7',
          user: 'Mei',
          date: '2026-11-18T09:00:00',
          contents: 'Is “wen call” the right word here, or “wen name”?',
          tagAdded: 1,
        },
        {
          id: 'c8',
          user: 'Daniel',
          date: '2026-11-30T13:15:00',
          contents: '“wen call” is right.',
          status: 'Resolved',
        },
      ],
    },
    {
      id: 't-roof',
      ...anchored(6, 'roof'),
      status: 'Todo',
      type: 'Normal',
      assignedUser: '',
      isRead: true,
      tagId: 2,
      comments: [
        {
          id: 'c9',
          user: 'Anna',
          date: '2026-11-26T15:40:00',
          contents: 'Q: The Hebrew word for “expanse”: “space” or “roof”?',
          tagAdded: 2,
        },
      ],
    },
    {
      id: 't-good',
      ...anchored(9, 'dry groun'),
      status: 'Todo',
      type: 'Normal',
      assignedUser: '',
      isRead: true,
      tagId: 12,
      comments: [
        {
          id: 'c90',
          user: 'Daniel',
          date: '2026-12-01T11:20:00',
          contents:
            'Good/interesting because: “dry groun” is how people here talk about land that is not swamp, so it reads naturally.',
          tagAdded: 12,
        },
      ],
    },
    {
      id: 't-people',
      ...anchored(26, 'people'),
      status: 'Todo',
      type: 'Normal',
      assignedUser: ME,
      isRead: true,
      tagId: 3,
      comments: [
        {
          id: 'c26',
          user: 'Daniel',
          date: '2026-11-29T10:10:00',
          contents: 'Is “people” too general? The Hebrew is “adam”, a human being.',
          assignedUser: 'Mei',
          tagAdded: 3,
        },
        {
          id: 'c27',
          user: 'Mei',
          date: '2026-12-01T09:00:00',
          contents: 'Our readers would hear “mankind” as men only. Saroj, what do you think?',
          assignedUser: ME,
        },
      ],
    },
    {
      id: 't-conflict-3',
      chapter: 1,
      verse: 3,
      ...UNANCHORED,
      status: 'Todo',
      type: 'Conflict',
      assignedUser: ME,
      isRead: false,
      tagId: -1,
      conflict: {
        kind: 'verseText',
        base: 'Den God wen say, “Make get light.” An light wen show up.',
        a: verse(3),
        b: 'Den God wen say, “Light, come!” An light wen show up.',
        combine: 'Den God wen say, “Light, come!” An had light.',
        history: [{ type: 'auto' }],
      },
      comments: [
        { id: 'c10', user: SEND_RECEIVE, date: '2026-12-03T17:10:00', contents: '' },
        {
          id: 'c11',
          user: 'Anna',
          date: '2026-12-04T08:05:00',
          contents: 'Saroj, please choose which change to keep.',
          assignedUser: ME,
        },
      ],
    },
    {
      id: 't-conflict-4',
      chapter: 1,
      verse: 4,
      ...UNANCHORED,
      status: 'Resolved',
      type: 'Conflict',
      assignedUser: ME,
      isRead: true,
      tagId: -1,
      conflict: {
        kind: 'verseText',
        base: 'God wen see da light was good, an he wen separate da light from da da dark.',
        a: 'God wen see how good da light was, an he wen separate da light from da da dark.',
        b: verse(4),
        decision: { choice: 'B', who: 'Anna', date: '2026-12-05T10:15:00' },
        history: [
          { type: 'auto' },
          { type: 'decided', choice: 'B', who: 'Anna', date: '2026-12-05T10:15:00' },
        ],
      },
      comments: [
        { id: 'c40', user: SEND_RECEIVE, date: '2026-12-04T16:40:00', contents: '' },
        {
          id: 'c41',
          user: 'Anna',
          date: '2026-12-05T10:15:00',
          contents: '',
          assignedUser: ME,
        },
      ],
    },
    {
      id: 't-conflict-6',
      chapter: 1,
      verse: 6,
      ...UNANCHORED,
      status: 'Todo',
      type: 'Conflict',
      assignedUser: '',
      isRead: true,
      tagId: -1,
      conflict: {
        kind: 'other',
        reason: 'duplicate verse number',
        a: verse(6),
        b: 'Den God wen say, “Make get one roof in da middle of da watta.”',
        history: [{ type: 'auto' }],
      },
      comments: [{ id: 'c60', user: SEND_RECEIVE, date: '2026-12-03T17:10:00', contents: '' }],
    },
    {
      id: 't-gen2-1',
      chapter: 2,
      verse: 1,
      selectedText: 'pau',
      contextBefore: 'So da heavens an da earth wen ',
      contextAfter: ', wit everyting inside dem.',
      status: 'Todo',
      type: 'Normal',
      assignedUser: ME,
      isRead: false,
      tagId: 13,
      comments: [
        {
          id: 'c13b',
          user: 'Anna',
          date: '2026-12-03T09:30:00',
          contents:
            'SUMMARY: Selected text is not clear in all dialects.\nCLEAR IN: North\nUNCLEAR IN: South\nBECAUSE: “pau” can mean “broken” or “dead” there.',
          assignedUser: ME,
          tagAdded: 13,
        },
      ],
    },
    {
      id: 't-gen2-2',
      chapter: 2,
      verse: 2,
      selectedText: 'wen rest',
      contextBefore: 'On da seventh day God ',
      contextAfter: ' from all his work.',
      status: 'Todo',
      type: 'Normal',
      assignedUser: '',
      isRead: true,
      tagId: 7,
      comments: [
        {
          id: 'c14',
          user: 'Daniel',
          date: '2026-11-24T10:00:00',
          contents: 'Does “wen rest” suggest God was tired? Consider “wen stop”.',
          tagAdded: 7,
        },
      ],
    },
  ];
}

// #endregion

// #region the Comments list's filters

export type NotesFilter =
  | { kind: 'preset'; id: string }
  | { kind: 'tag'; tagId: number }
  | { kind: 'conflicts' }
  | { kind: 'waiting' };

export type VersesScope = 'verse' | 'chapter' | 'book' | 'all';

export type ListFilter = { notes: NotesFilter; verses: VersesScope; search: string };

export type SortOrder = 'verse' | 'date' | 'assigned';

export const PRESETS = [
  { id: 'unresolvedMine', label: 'Unresolved comments assigned to me' },
  { id: 'unresolved', label: 'Unresolved comments' },
  { id: 'unreadMine', label: 'Unread comments assigned to me' },
  { id: 'unread', label: 'Unread comments' },
  { id: 'unreadUnresolved', label: 'Unread and unresolved comments' },
  { id: 'recentCreated', label: 'Recently created' },
  { id: 'recentResolved', label: 'Recently resolved' },
  { id: 'resolved', label: 'Resolved comments' },
  { id: 'all', label: 'All comments' },
  { id: 'unsaved', label: 'Unsaved comments' },
] as const;

export const VERSES_SCOPES: readonly { id: VersesScope; label: string }[] = [
  { id: 'verse', label: 'Current verse' },
  { id: 'chapter', label: 'Current chapter' },
  { id: 'book', label: 'Current book' },
  { id: 'all', label: 'All books' },
];

export const SORTS: readonly { id: SortOrder; label: string }[] = [
  { id: 'verse', label: 'Sort by verse' },
  { id: 'date', label: 'Sort by date' },
  { id: 'assigned', label: 'Assigned to' },
];

/** Simple's Comments list starts on the unresolved comments of the current chapter. */
export const FIRST_FILTER: ListFilter = {
  notes: { kind: 'preset', id: 'unresolved' },
  verses: 'chapter',
  search: '',
};

export const WAITING_FILTER_NAME = 'Waiting for you in other chapters';

/** "Recently" counts back from the day the sample data was written. */
const SAMPLE_TODAY = '2026-12-04';
function daysBeforeSample(days: number) {
  const date = new Date(`${SAMPLE_TODAY}T12:00:00`);
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

/** Unread or unresolved, and assigned to the user or in a discussion they started or replied to. */
export function isWaitingForMe(thread: Thread) {
  return (
    (thread.status !== 'Resolved' || !thread.isRead) &&
    (thread.assignedUser === ME || thread.comments.some((comment) => comment.user === ME))
  );
}

function lastDate(thread: Thread) {
  return thread.comments.reduce((latest, c) => (c.date > latest ? c.date : latest), '');
}

function resolvedDate(thread: Thread) {
  return [...thread.comments].reverse().find((c) => c.status === 'Resolved')?.date ?? '';
}

function matchesNotes(
  thread: Thread,
  notes: NotesFilter,
  location: EditorLocation,
  hasDraft: boolean,
) {
  if (notes.kind === 'tag') return thread.tagId === notes.tagId;
  if (notes.kind === 'conflicts') return thread.type === 'Conflict' && thread.status !== 'Resolved';
  if (notes.kind === 'waiting') return !isInChapterOf(thread, location) && isWaitingForMe(thread);
  const isOpen = thread.status !== 'Resolved';
  switch (notes.id) {
    case 'unresolvedMine':
      return isOpen && thread.assignedUser === ME;
    case 'unresolved':
      return isOpen;
    case 'unreadMine':
      return !thread.isRead && thread.assignedUser === ME;
    case 'unread':
      return !thread.isRead;
    case 'unreadUnresolved':
      return !thread.isRead && isOpen;
    case 'recentCreated':
      return shortDate(thread.comments[0].date) >= daysBeforeSample(7);
    case 'recentResolved':
      return !isOpen && shortDate(resolvedDate(thread)) >= daysBeforeSample(7);
    case 'resolved':
      return !isOpen;
    case 'unsaved':
      return hasDraft;
    default:
      return true;
  }
}

/** Every thread is in Genesis: whether it is in the chapter `location` is in. */
export function isInChapterOf(thread: Thread, location: EditorLocation) {
  return location.book === COMBINED_BOOK && thread.chapter === location.chapter;
}

function matchesVerses(thread: Thread, scope: VersesScope, location: EditorLocation) {
  if (scope === 'all') return true;
  if (scope === 'book') return location.book === COMBINED_BOOK;
  if (!isInChapterOf(thread, location)) return false;
  return scope === 'chapter' || thread.verse === location.verse;
}

/** The threads the Comments list shows, in its sort order. */
export function listedThreads(
  threads: readonly Thread[],
  filter: ListFilter,
  sort: SortOrder,
  location: EditorLocation,
  verses: readonly string[],
  draftIds: ReadonlySet<string>,
): Thread[] {
  const query = filter.search.trim().toLowerCase();
  const list = threads.filter(
    (thread) =>
      matchesNotes(thread, filter.notes, location, draftIds.has(thread.id)) &&
      matchesVerses(thread, filter.verses, location) &&
      (!query || thread.comments.some((c) => c.contents.toLowerCase().includes(query))),
  );
  const byVerse = (a: Thread, b: Thread) =>
    a.chapter - b.chapter ||
    a.verse - b.verse ||
    anchorStart(verses[a.verse - 1] ?? '', a) - anchorStart(verses[b.verse - 1] ?? '', b);
  if (sort === 'date') return list.sort((a, b) => (lastDate(a) < lastDate(b) ? 1 : -1));
  if (sort === 'assigned') {
    const rank = (thread: Thread) => {
      if (thread.assignedUser === TEAM) return 2;
      return thread.assignedUser ? 1 : 3;
    };
    return list.sort(
      (a, b) => rank(a) - rank(b) || a.assignedUser.localeCompare(b.assignedUser) || byVerse(a, b),
    );
  }
  return list.sort(byVerse);
}

export function notesFilterLabel(notes: NotesFilter) {
  if (notes.kind === 'preset') return PRESETS.find((p) => p.id === notes.id)?.label ?? '';
  if (notes.kind === 'tag') return tagOf(notes.tagId).name;
  if (notes.kind === 'conflicts') return 'Conflicts';
  return WAITING_FILTER_NAME;
}

/** The comments filter as the caption shows it, without the word "comments". */
export function notesChipLabel(notes: NotesFilter) {
  if (notes.kind === 'preset' && notes.id === 'all') return 'All comments';
  return notesFilterLabel(notes).replace(/ comments\b/, '');
}

// #endregion

// #region conflicts

/** The verse a conflict's choice puts in the text. */
export function conflictVersion(conflict: ConflictDetails, choice: ConflictChoice) {
  if (choice === 'B') return conflict.b;
  if (choice === 'Combine') return conflict.combine ?? conflict.a;
  return conflict.a;
}

/**
 * 'other' (Paratext merged it itself), 'superseded' (the verse changed since the conflict, or since
 * its choice, was recorded), 'decided' (a choice was saved), or 'open'.
 */
export function conflictState(
  thread: Thread,
  verses: readonly string[],
): 'other' | 'superseded' | 'decided' | 'open' {
  const { conflict } = thread;
  if (!conflict || conflict.kind === 'other') return 'other';
  const expected = conflictVersion(conflict, conflict.decision?.choice ?? 'A');
  if (thread.chapter === 1 && verses[thread.verse - 1] !== expected) return 'superseded';
  return conflict.decision ? 'decided' : 'open';
}

/**
 * Whether the user, a Translator, can choose and reopen: only when the conflict is assigned to
 * them. Otherwise the controls show disabled, because they can assign it to themselves.
 */
export const canActOnConflict = (thread: Thread) => thread.assignedUser === ME;

const CHOICE_NAME: Record<ConflictChoice, string> = {
  A: 'change A',
  B: 'change B',
  Combine: 'the combined changes',
};

export const CHOOSE_CHANGE = 'Choose which change to keep.';

/**
 * One line of a conflict's History. A reopen is not an entry; a later decision is one only when it
 * changes the choice (`isChange`).
 */
export function historyText(entry: ConflictHistoryEntry, isSuperseded: boolean, isChange: boolean) {
  if (entry.type === 'auto') return 'System kept change A automatically';
  if (isChange)
    return `${entry.who} changed the decision to keep ${CHOICE_NAME[entry.choice]} — ${shortDate(entry.date)}`;
  return isSuperseded
    ? `${entry.who} decided to keep ${CHOICE_NAME[entry.choice]} — ${shortDate(entry.date)}`
    : `${entry.who} resolved the comment, keeping ${CHOICE_NAME[entry.choice]} — ${shortDate(entry.date)}`;
}

/**
 * What Send/Receive traced about the two changes of a conflict note, as the story's demo switches
 * it: who made each change, on which computer, in which app. `unknown`: the tracing failed, or a
 * side had more than one author.
 */
export type ConflictCase = 'twoPeople' | 'twoComputers' | 'twoApps' | 'twoCopies' | 'unknown';

export const CONFLICT_CASE_OPTION: DesignOption = {
  id: 'comments.conflictCase',
  label: 'Conflict case',
  question:
    'Demo only: what Send/Receive traced about the two changes in the conflict note on GEN 1:3. The note’s wording follows it.',
  choices: [
    { value: 'twoPeople', label: 'Two people' },
    { value: 'twoComputers', label: 'One person, 2 PCs' },
    { value: 'twoApps', label: 'One person, PT9 + 10' },
    { value: 'twoCopies', label: 'Same PC and app' },
    { value: 'unknown', label: 'Can’t tell' },
  ],
  defaultValue: 'twoPeople',
};

export const CONFLICT_READER_OPTION: DesignOption = {
  id: 'comments.conflictReader',
  label: 'Reader',
  question:
    'Demo only: whether the person reading the conflict note made the change it names (the story has no real user to tell).',
  choices: [
    { value: 'changer', label: 'The person who changed it' },
    { value: 'other', label: 'Anyone else' },
  ],
  defaultValue: 'other',
};

const CONFLICT_CASES: readonly ConflictCase[] = [
  'twoPeople',
  'twoComputers',
  'twoApps',
  'twoCopies',
  'unknown',
];

export function toConflictCase(value: string): ConflictCase {
  return CONFLICT_CASES.find((conflictCase) => conflictCase === value) ?? 'twoPeople';
}

type TracedChange = { who: string; date: string; computer: string; app: string };

/** The traced facts of each demo case: change A is in the text now, change B was set aside. */
const TRACED_CHANGES: Record<
  Exclude<ConflictCase, 'unknown'>,
  { a: TracedChange; b: TracedChange }
> = {
  twoPeople: {
    a: { who: 'Mei', date: '2026-12-03T09:14:00', computer: 'MEI-PC', app: 'Paratext 10' },
    b: { who: 'Joel', date: '2026-12-03T10:02:00', computer: 'JOEL-LAPTOP', app: 'Paratext 10' },
  },
  twoComputers: {
    a: { who: ME, date: '2026-12-03T09:14:00', computer: 'SAROJ-LAPTOP', app: 'Paratext 10' },
    b: { who: ME, date: '2026-12-03T10:02:00', computer: 'OFFICE-PC', app: 'Paratext 10' },
  },
  twoApps: {
    a: { who: ME, date: '2026-12-03T09:14:00', computer: 'SAROJ-LAPTOP', app: 'Paratext 10' },
    b: { who: ME, date: '2026-12-03T10:02:00', computer: 'SAROJ-LAPTOP', app: 'Paratext 9' },
  },
  twoCopies: {
    a: { who: ME, date: '2026-12-03T09:14:00', computer: 'SAROJ-LAPTOP', app: 'Paratext 10' },
    b: { who: ME, date: '2026-12-03T10:02:00', computer: 'SAROJ-LAPTOP', app: 'Paratext 10' },
  },
};

/** How a conflict note names its two changes, for one reader. */
export type ConflictWording = {
  heading: string;
  /** The tiles' labels. */
  label: Record<'A' | 'B', string>;
  /** The tiles' meta lines. */
  meta: Record<'A' | 'B', string>;
  /** The primary button, without " and resolve". */
  keep: Record<'A' | 'B', string>;
};

/** "2026-12-03, 09:14". */
const dateTime = (iso: string) => `${iso.slice(0, 10)}, ${iso.slice(11, 16)}`;

/**
 * The note's wording, from the traced facts of `conflictCase` and whether the reader made the
 * changes (`isChanger`; for two people, the reader is the one who made change A). Who made each
 * change decides between names, "you", computers, apps, or nothing when it can't be told.
 */
export function conflictWording(
  conflictCase: ConflictCase,
  isChanger: boolean,
  reference: string,
): ConflictWording {
  if (conflictCase === 'unknown')
    return {
      heading: `${reference} was changed in two places.`,
      label: { A: 'Change in the text', B: 'Change set aside' },
      meta: { A: 'kept in the text when the copies were merged', B: 'not in the text' },
      keep: { A: 'Keep the change in the text', B: 'Keep the change set aside' },
    };
  const { a, b } = TRACED_CHANGES[conflictCase];
  const meta = {
    A: `${dateTime(a.date)} · in the text now`,
    B: `${dateTime(b.date)} · not in the text`,
  };
  if (a.who !== b.who) {
    const aName = isChanger ? 'Your' : `${a.who}’s`;
    return {
      heading: `${isChanger ? 'You' : a.who} and ${b.who} both changed ${reference}.`,
      label: { A: `${aName} change`, B: `${b.who}’s change` },
      meta,
      keep: { A: `Keep ${isChanger ? 'your' : `${a.who}’s`} change`, B: `Keep ${b.who}’s change` },
    };
  }
  const aWhen = a.date < b.date ? 'earlier' : 'later';
  const bWhen = aWhen === 'earlier' ? 'later' : 'earlier';
  if (!isChanger)
    return {
      heading: `${a.who} changed ${reference} twice.`,
      label: { A: `${a.who}’s ${aWhen} change`, B: `${a.who}’s ${bWhen} change` },
      meta,
      keep: { A: `Keep ${a.who}’s ${aWhen} change`, B: `Keep ${a.who}’s ${bWhen} change` },
    };
  if (a.computer !== b.computer)
    return {
      heading: `You changed ${reference} on two computers.`,
      label: { A: `Your change on ${a.computer}`, B: `Your change on ${b.computer}` },
      meta,
      keep: { A: `Keep the ${a.computer} change`, B: `Keep the ${b.computer} change` },
    };
  if (a.app !== b.app) {
    const apps = [a.app, b.app].sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
    return {
      heading: `You changed ${reference} in ${apps[0]} and in ${apps[1]}.`,
      label: { A: `Your change in ${a.app}`, B: `Your change in ${b.app}` },
      meta,
      keep: { A: `Keep the ${a.app} change`, B: `Keep the ${b.app} change` },
    };
  }
  return {
    heading: `You changed ${reference} in two copies of the project.`,
    label: { A: `Your ${aWhen} change`, B: `Your ${bWhen} change` },
    meta,
    keep: { A: `Keep your ${aWhen} change`, B: `Keep your ${bWhen} change` },
  };
}

/** The first line of a conflict comment, also its summary's heading in the list. */
export function conflictHeading(thread: Thread, verses: readonly string[]) {
  return conflictState(thread, verses) === 'open' && canActOnConflict(thread)
    ? `Conflict · ${CHOOSE_CHANGE}`
    : 'Conflict';
}

export type DiffPart = { kind: 'same' | 'ins' | 'del'; text: string };

/** Word-level differences from `before` to `after` (longest common subsequence of words). */
export function wordDiff(before: string, after: string): DiffPart[] {
  const splitter = /(\s+|[.,;:!?“”‘’—])/;
  const x = before.split(splitter).filter(Boolean);
  const y = after.split(splitter).filter(Boolean);
  const table = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i -= 1)
    for (let j = y.length - 1; j >= 0; j -= 1)
      table[i][j] =
        x[i] === y[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const out: DiffPart[] = [];
  const push = (kind: DiffPart['kind'], text: string) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += text;
    else out.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) {
      push('same', x[i]);
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      push('del', x[i]);
      i += 1;
    } else {
      push('ins', y[j]);
      j += 1;
    }
  }
  while (i < x.length) {
    push('del', x[i]);
    i += 1;
  }
  while (j < y.length) {
    push('ins', y[j]);
    j += 1;
  }
  return out;
}

// #endregion

/**
 * Whether the verse a thread is anchored in has changed since the thread was made, so its stored
 * context no longer reads as the verse does now.
 */
export function hasVerseChanged(thread: Thread, verses: readonly string[]) {
  return (
    thread.chapter === 1 &&
    !!thread.selectedText &&
    thread.verseAtCreation !== undefined &&
    verses[thread.verse - 1] !== thread.verseAtCreation
  );
}
