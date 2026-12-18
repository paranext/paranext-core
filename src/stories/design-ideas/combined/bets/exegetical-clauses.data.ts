/**
 * Clauses and roles for the Source Language Tools' side-by-side view: each sample verse of
 * {@link SOURCE_VERSES} cut into clauses (the Hebrew words of the clause beside its Berean Standard
 * Bible wording), and the role each Hebrew word plays in its clause.
 *
 * SAMPLE DATA, simplified from the kind of clause analysis MACULA Hebrew carries. The roles, their
 * labels, line styles and colours are the Source Language Tools sketch's.
 */
import { SOURCE_VERSES, type SourceVerse } from './exegetical-hebrew.data';

export type RoleKey = 'v' | 's' | 'o' | 'o2' | 'p' | 'pp' | 'adv' | 'io' | 'vc' | 'aux';

/** Each role's label and its line, the cue that does not rely on colour. */
export const ROLES: Readonly<Record<RoleKey, { label: string; cue: string }>> = {
  v: { label: 'verb', cue: 'underline solid' },
  s: { label: 'subject', cue: 'underline double' },
  o: { label: 'object', cue: 'underline dashed' },
  o2: { label: '2nd object', cue: 'underline dotted' },
  p: { label: 'predicate', cue: 'underline wavy' },
  pp: { label: 'prep. phrase', cue: 'overline solid' },
  adv: { label: 'adverbial', cue: 'overline dashed' },
  io: { label: 'indirect object', cue: 'overline dotted' },
  vc: { label: 'copula', cue: 'overline double' },
  aux: { label: 'address', cue: 'overline wavy' },
};

/** Light and dark colour of each role. */
const ROLE_COLORS: Readonly<Record<RoleKey, { light: string; dark: string }>> = {
  v: { light: '#c0392b', dark: '#ff8a7a' },
  s: { light: '#1f5fa8', dark: '#7fb2ff' },
  o: { light: '#2e7d32', dark: '#7fd18a' },
  o2: { light: '#00796b', dark: '#5fd1c0' },
  p: { light: '#7b3fa0', dark: '#d29cf0' },
  pp: { light: '#b4610f', dark: '#f0a85a' },
  adv: { light: '#7a6a00', dark: '#d6c65a' },
  io: { light: '#a3336d', dark: '#f08cc0' },
  vc: { light: '#8a4b2a', dark: '#d9a07a' },
  aux: { light: '#b03a48', dark: '#ff9aa6' },
};

const roleKeys = Object.keys(ROLES).filter((key): key is RoleKey => key in ROLES);

/**
 * The role colours and lines, for elements inside `.slt-roles` with a `data-role`, plus the word
 * highlights: `data-hot` while it or its counterpart is hovered, `data-picked` once clicked.
 */
export const ROLE_CSS = [
  `.slt-roles { ${roleKeys.map((key) => `--r-${key}:${ROLE_COLORS[key].light};`).join(' ')} }`,
  `html[class*="dark"] .slt-roles { ${roleKeys.map((key) => `--r-${key}:${ROLE_COLORS[key].dark};`).join(' ')} }`,
  ...roleKeys.map(
    (key) =>
      `.slt-roles [data-role="${key}"] { color: var(--r-${key}); text-decoration: ${ROLES[key].cue}; text-decoration-thickness: 1px; text-underline-offset: 3px; }`,
  ),
  '.slt-word { cursor: pointer; border-radius: 3px; padding: 0 1px; }',
  '.slt-word:focus-visible { outline: 2px solid var(--ring); outline-offset: 1px; }',
  '.slt-word[data-hot] { background: color-mix(in oklab, var(--primary) 16%, transparent); }',
  '.slt-word[data-picked] { background: color-mix(in oklab, var(--primary) 28%, transparent); }',
].join('\n');

/** One clause: how many of the verse's Hebrew words it takes, and its English. */
export type Clause = { wordCount: number; english: string; indent?: number };

type VerseAnalysis = {
  /** One role per Hebrew word, space-separated; `-` for a word with no role. */
  roles: string;
  /** In order; their English, joined by spaces, is the verse's English. */
  clauses: readonly Clause[];
};

const ANALYSIS: Readonly<Record<number, VerseAnalysis>> = {
  1: {
    roles: 'adv v s o o o o',
    clauses: [{ wordCount: 7, english: 'In the beginning God created the heavens and the earth.' }],
  },
  2: {
    roles: 's vc p p s pp pp pp s s v pp pp pp',
    clauses: [
      { wordCount: 4, english: 'Now the earth was formless and void,' },
      { wordCount: 4, english: 'and darkness was over the surface of the deep.' },
      {
        wordCount: 6,
        english: 'And the Spirit of God was hovering over the surface of the waters.',
      },
    ],
  },
  3: {
    roles: 'v s v s v s',
    clauses: [
      { wordCount: 2, english: 'And God said,' },
      { wordCount: 2, english: '“Let there be light,”', indent: 1 },
      { wordCount: 2, english: 'and there was light.' },
    ],
  },
  4: {
    roles: 'v s o o - p v s pp pp pp pp',
    clauses: [
      { wordCount: 6, english: 'And God saw that the light was good,' },
      { wordCount: 6, english: 'and He separated the light from the darkness.' },
    ],
  },
  5: {
    roles: 'v s io o io v o v s v s p p',
    clauses: [
      { wordCount: 4, english: 'God called the light “day,”' },
      { wordCount: 3, english: 'and the darkness He called “night.”' },
      { wordCount: 2, english: 'And there was evening,' },
      { wordCount: 4, english: 'and there was morning—the first day.' },
    ],
  },
  21: {
    roles: 'v s o o o o o o o o - v s adv o o o o adv v s - p',
    clauses: [
      {
        wordCount: 10,
        english: 'So God created the great sea creatures and every living thing that moves,',
      },
      {
        wordCount: 4,
        english: 'with which the waters teemed according to their kinds,',
        indent: 1,
      },
      { wordCount: 5, english: 'and every bird of flight after its kind.' },
      { wordCount: 4, english: 'And God saw that it was good.' },
    ],
  },
  26: {
    roles: 'v s v o adv adv v pp pp pp pp pp pp pp pp pp v pp pp',
    clauses: [
      { wordCount: 2, english: 'Then God said,' },
      { wordCount: 4, english: '“Let Us make man in Our image, after Our likeness,', indent: 1 },
      {
        wordCount: 13,
        english:
          'to rule over the fish of the sea and the birds of the air, over the livestock, and over all the earth itself and every creature that crawls upon it.”',
        indent: 2,
      },
    ],
  },
  27: {
    roles: 'v s o o adv adv adv v o o o v o',
    clauses: [
      { wordCount: 5, english: 'So God created man in His own image;' },
      { wordCount: 4, english: 'in the image of God He created him;' },
      { wordCount: 4, english: 'male and female He created them.' },
    ],
  },
};

const isRoleKey = (value: string): value is RoleKey => value in ROLES;

/** A verse's analysis: only the Genesis 1 sample verses have one. */
const analysisOf = (verse: SourceVerse) =>
  SOURCE_VERSES.includes(verse) ? ANALYSIS[verse.verse] : undefined;

/** The role of each of a verse's Hebrew words, by index. */
export function rolesOf(verse: SourceVerse): (RoleKey | undefined)[] {
  const roles = analysisOf(verse)?.roles.split(' ') ?? [];
  return verse.words.map((_, index) => {
    const role = roles[index];
    return role && isRoleKey(role) ? role : undefined;
  });
}

/** A verse's clauses; the whole verse as one clause if it has no analysis. */
export function clausesOf(verse: SourceVerse): readonly Clause[] {
  return analysisOf(verse)?.clauses ?? [{ wordCount: verse.words.length, english: verse.english }];
}

/** The roles used in the sample verses, in the legend's order. */
export const ROLES_IN_USE: readonly RoleKey[] = roleKeys.filter((key) =>
  SOURCE_VERSES.some((verse) => rolesOf(verse).includes(key)),
);
