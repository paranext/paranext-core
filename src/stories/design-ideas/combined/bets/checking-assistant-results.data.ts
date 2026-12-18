/**
 * Sample data for the Checking Assistant bet: the Basic checks Paratext runs, the findings they
 * make in the Genesis 1 draft (its planted slips), the questions the Assistant's AI meaning check
 * asks about it, and the one gap in the Basic checks setup.
 *
 * A Basic finding is found again from the verse text each time it is shown (`isFoundIn`), as Basic
 * checks run on their own as you edit: fixing the slip clears the finding. The meaning questions
 * come from an AI run, so they stay until answered.
 */
import { verseRef } from '../combined-text.data';

/** The checks Paratext runs, by their Paratext 9 ids, in the order "Checks to run" lists them. */
export const BASIC_CHECKS = [
  { id: 'Capitalization', name: 'Capitalization' },
  { id: 'ChapterVerse', name: 'Chapter/Verse Numbers' },
  { id: 'Character', name: 'Characters' },
  { id: 'QuotedText', name: 'Footnote quotes' },
  { id: 'Marker', name: 'Markers' },
  { id: 'ParagraphFinalPunctuation', name: 'Markers missing final punctuation' },
  { id: 'Numbers', name: 'Numbers' },
  { id: 'Punctuation', name: 'Punctuation' },
  { id: 'QuotationTypes', name: 'Quotation types' },
  { id: 'Quotation', name: 'Quotations' },
  { id: 'Reference', name: 'References' },
  { id: 'RepeatedWord', name: 'Repeated Words' },
  { id: 'Schema', name: 'Schema' },
  { id: 'MatchedPairs', name: 'Unmatched Pairs of Punctuation' },
] as const;

export type BasicCheckId = (typeof BASIC_CHECKS)[number]['id'];

export function basicCheckName(id: BasicCheckId): string {
  return BASIC_CHECKS.find((check) => check.id === id)?.name ?? id;
}

/** Every check runs at first except Quotation types, which Paratext 9 also leaves off. */
export const INITIAL_ENABLED_CHECKS: readonly BasicCheckId[] = BASIC_CHECKS.map(
  (check) => check.id,
).filter((id) => id !== 'QuotationTypes');

/** The Configure Basic Checks window's sections: issues, checks to run, every rule by topic, log. */
export type ConfigureSectionId =
  | 'issues'
  | 'checksToRun'
  | 'quotes'
  | 'numbers'
  | 'refs'
  | 'chars'
  | 'punct'
  | 'repeated'
  | 'caps'
  | 'markers'
  | 'changes';

/** The topics, in the window's order, with the check each one sets up. */
export const RULE_TOPICS: readonly {
  id: ConfigureSectionId;
  title: string;
  checks: readonly BasicCheckId[];
}[] = [
  { id: 'quotes', title: 'Quotations', checks: ['Quotation', 'QuotationTypes', 'QuotedText'] },
  { id: 'numbers', title: 'Numbers', checks: ['Numbers'] },
  { id: 'refs', title: 'References', checks: ['Reference'] },
  { id: 'chars', title: 'Characters', checks: ['Character'] },
  { id: 'punct', title: 'Punctuation', checks: ['Punctuation', 'MatchedPairs'] },
  { id: 'repeated', title: 'Repeated words', checks: ['RepeatedWord'] },
  { id: 'caps', title: 'Capital letters', checks: ['Capitalization'] },
  {
    id: 'markers',
    title: 'Markers',
    checks: ['Marker', 'ParagraphFinalPunctuation', 'ChapterVerse', 'Schema'],
  },
];

/** A finding of one Basic check. */
export type BasicFinding = {
  kind: 'basic';
  id: string;
  verse: number;
  check: BasicCheckId;
  /** The words to mark in the verse: an exact substring of the draft. */
  mark: string;
  /** Whether the verse text still has the slip. */
  isFoundIn: (text: string) => boolean;
  question: string;
  /** "Why the Assistant asks". */
  why: string;
  /** The change "Yes, we need to change this" offers: the first `from` in the verse becomes `to`. */
  fix: { from: string; to: string; label: string };
  /** What "No, our text is correct" asks next, and what allowing it everywhere records. */
  allow: { key: string; ask: string; label: string; change: string };
  /** The rules topic the finding's setting lives under. */
  topic: ConfigureSectionId;
  /** The chapter the finding is in, when it is not Genesis 1. */
  place?: { book: string; chapter: number };
};

/** A question from the Assistant's AI meaning check. */
export type MeaningQuestion = {
  kind: 'meaning';
  id: string;
  verse: number;
  /** The Assistant's four lenses on meaning. */
  lens: 'Accuracy' | 'Clarity' | 'Naturalness' | 'Biblical terms';
  mark: string;
  question: string;
  detail: string;
  /** How published translations say it, for comparison. */
  others: string;
  /** A rewording the Assistant offers, applied as a fix would be. */
  suggestion?: { from: string; to: string; label: string };
};

export type CheckingResult = BasicFinding | MeaningQuestion;

export const BASIC_FINDINGS: readonly BasicFinding[] = [
  {
    kind: 'basic',
    id: 'basic-repeated-4',
    verse: 4,
    check: 'RepeatedWord',
    mark: 'da da',
    isFoundIn: (text) => /\bda da\b/i.test(text),
    question: 'The same word twice: “da da”',
    why: 'The same word comes twice in a row.',
    fix: { from: 'da da', to: 'da', label: 'Change “da da” to “da”' },
    allow: {
      key: 'repeated:da',
      ask: 'Is this right everywhere in your text: da da',
      label: 'Allow “da da” everywhere',
      change: 'Repeated words: allowed “da da”',
    },
    topic: 'repeated',
  },
  {
    kind: 'basic',
    id: 'basic-quote-6',
    verse: 6,
    check: 'Quotation',
    mark: 'watta from watta.',
    isFoundIn: (text) => (text.match(/“/g)?.length ?? 0) > (text.match(/”/g)?.length ?? 0),
    question: 'A quote opens here and is not closed',
    why: 'The “ before “Make get one roof” is never closed, and the next verse doesn’t carry the speech on.',
    fix: { from: 'watta from watta.', to: 'watta from watta.”', label: 'Add ” at the end' },
    allow: {
      key: 'quotes:open-at-verse-end',
      ask: 'Can a quote stay open at the end of a verse everywhere in your text?',
      label: 'Allow it everywhere',
      change: 'Quotations: a quote may stay open at the end of a verse',
    },
    topic: 'quotes',
  },
  {
    kind: 'basic',
    id: 'basic-caps-11',
    verse: 11,
    check: 'Capitalization',
    mark: 'god',
    isFoundIn: (text) => /\bgod\b/.test(text),
    question: '“god” starts with a small letter',
    why: 'Everywhere else in Genesis 1 your text writes “God” with a capital letter.',
    fix: { from: 'Den god', to: 'Den God', label: 'Change “god” to “God”' },
    allow: {
      key: 'caps:god',
      ask: 'Can “god” start with a small letter everywhere in your text?',
      label: 'Allow “god” everywhere',
      change: 'Capital letters: allowed “god” with a small letter',
    },
    topic: 'caps',
  },
  {
    kind: 'basic',
    id: 'basic-space-14',
    verse: 14,
    check: 'Punctuation',
    mark: 'years ,',
    isFoundIn: (text) => / ,/.test(text),
    question: 'A space before “,”',
    why: 'Your punctuation rules don’t allow a space before a comma.',
    fix: { from: 'years ,', to: 'years,', label: 'Remove the space' },
    allow: {
      key: 'punct:space-before-comma',
      ask: 'Can a space come before “,” everywhere in your text?',
      label: 'Allow a space before “,” everywhere',
      change: 'Punctuation: allowed a space before “,”',
    },
    topic: 'punct',
  },
];

/**
 * What the Basic checks find in Exodus 1, 1 Chronicles 29 and John 1, where only they have run (the
 * AI checks have not). Nothing was planted there: each finding is something the rules question in
 * the text as it is, which the team may well answer "Our text is correct".
 */
const EXODUS_1 = { book: 'EXO', chapter: 1 };
const FIRST_CHRONICLES_29 = { book: '1CH', chapter: 29 };
const JOHN_1 = { book: 'JHN', chapter: 1 };
export const OTHER_CHAPTER_FINDINGS: readonly BasicFinding[] = [
  {
    kind: 'basic',
    id: 'basic-exo-colon-1',
    place: EXODUS_1,
    verse: 1,
    check: 'Punctuation',
    mark: 'whole family:',
    isFoundIn: (text) => /:$/.test(text),
    question: 'A verse ends with “:”',
    why: 'Your punctuation rules don’t list “:” at the end of a verse. Here it leads into the names in verses 2 to 4.',
    fix: { from: 'whole family:', to: 'whole family.', label: 'Change “:” to “.”' },
    allow: {
      key: 'punct:colon-at-verse-end',
      ask: 'Can a verse end with “:” everywhere in your text?',
      label: 'Allow “:” at the end of a verse everywhere',
      change: 'Punctuation: allowed “:” at the end of a verse',
    },
    topic: 'punct',
  },
  {
    kind: 'basic',
    id: 'basic-exo-hyphen-17',
    place: EXODUS_1,
    verse: 17,
    check: 'Character',
    mark: 'baby-helper',
    isFoundIn: (text) => /baby-helper/.test(text),
    question: '“-” is not one of your characters',
    why: 'The hyphen in “baby-helper” is not in your list of valid characters. It comes back in verses 18 to 21.',
    fix: { from: 'baby-helper', to: 'baby helper', label: 'Change to “baby helper”' },
    allow: {
      key: 'chars:hyphen',
      ask: 'Is “-” a valid character everywhere in your text?',
      label: 'Allow “-” everywhere',
      change: 'Characters: allowed “-”',
    },
    topic: 'chars',
  },
  {
    kind: 'basic',
    id: 'basic-1ch-caps-12',
    place: FIRST_CHRONICLES_29,
    verse: 12,
    check: 'Capitalization',
    mark: 'da Boss',
    isFoundIn: (text) => /\bda Boss\b/.test(text),
    question: '“Boss” starts with a capital letter in the middle of a sentence',
    why: 'Everywhere else in 1 Chronicles 29 your text writes “bosses” with a small letter.',
    fix: { from: 'da Boss', to: 'da boss', label: 'Change to “da boss”' },
    allow: {
      key: 'caps:Boss',
      ask: 'Can “Boss” start with a capital letter everywhere in your text?',
      label: 'Allow “Boss” everywhere',
      change: 'Capital letters: allowed “Boss” with a capital letter',
    },
    topic: 'caps',
  },
  {
    kind: 'basic',
    id: 'basic-1ch-hyphen-27',
    place: FIRST_CHRONICLES_29,
    verse: 27,
    check: 'Character',
    mark: 'thirty-three',
    isFoundIn: (text) => /thirty-three/.test(text),
    question: '“-” is not one of your characters',
    why: 'The hyphen in “thirty-three” is not in your list of valid characters.',
    fix: { from: 'thirty-three', to: 'thirty three', label: 'Change to “thirty three”' },
    allow: {
      key: 'chars:hyphen',
      ask: 'Is “-” a valid character everywhere in your text?',
      label: 'Allow “-” everywhere',
      change: 'Characters: allowed “-”',
    },
    topic: 'chars',
  },
  {
    kind: 'basic',
    id: 'basic-jhn-quotes-21',
    place: JOHN_1,
    verse: 21,
    check: 'Quotation',
    mark: '“No.” “You da Prophet?”',
    isFoundIn: (text) => /” “/.test(text),
    question: 'One quote follows another with no words between them',
    why: 'Your quotation rules expect words such as “dey wen aks” when the speaker changes.',
    fix: {
      from: '“No.” “You da Prophet?”',
      to: '“No.” Dey wen aks, “You da Prophet?”',
      label: 'Add “Dey wen aks,” between them',
    },
    allow: {
      key: 'quotes:adjacent',
      ask: 'Can one quote follow another with no words between them everywhere in your text?',
      label: 'Allow it everywhere',
      change: 'Quotations: one quote may follow another directly',
    },
    topic: 'quotes',
  },
  {
    kind: 'basic',
    id: 'basic-jhn-caps-51',
    place: JOHN_1,
    verse: 51,
    check: 'Capitalization',
    mark: 'Guy Dat Come Man',
    isFoundIn: (text) => /\bDat Come\b/.test(text),
    question: '“Dat” starts with a capital letter in the middle of a sentence',
    why: 'Everywhere else in John 1 your text writes “dat” with a small letter.',
    fix: { from: 'Dat Come', to: 'dat come', label: 'Change to “dat come”' },
    allow: {
      key: 'caps:Dat',
      ask: 'Can “Dat” start with a capital letter everywhere in your text?',
      label: 'Allow “Dat” everywhere',
      change: 'Capital letters: allowed “Dat” with a capital letter',
    },
    topic: 'caps',
  },
];

export const MEANING_QUESTIONS: readonly MeaningQuestion[] = [
  {
    kind: 'meaning',
    id: 'meaning-spirit-2',
    verse: 2,
    lens: 'Biblical terms',
    mark: 'God’s Spirit',
    question: 'Will readers understand “God’s Spirit” as God’s own Spirit?',
    detail:
      'The Hebrew word here can mean wind, breath or spirit. Your text says “God’s Spirit”; some translations say “a mighty wind”. Check that it is the term your team uses for the Spirit elsewhere.',
    others: 'WEB: God’s Spirit · BSB: the Spirit of God · NRSV: a wind from God',
  },
  {
    kind: 'meaning',
    id: 'meaning-roof-6',
    verse: 6,
    lens: 'Clarity',
    mark: 'roof',
    question: 'Will readers picture a “roof” here?',
    detail:
      'The Hebrew word describes something stretched or hammered out. A roof may make readers think of a house. Whatever word you choose, it comes back in verses 7, 8, 14, 15, 17 and 20.',
    others: 'WEB: expanse · BSB: expanse · KJV: firmament',
  },
  {
    kind: 'meaning',
    id: 'meaning-us-26',
    verse: 26,
    lens: 'Accuracy',
    mark: 'Us go make people fo look jalike us',
    question: 'Who are “us” here?',
    detail:
      'God speaks in the plural. Readers may think God is talking to angels or to other gods. Your text keeps the plural, as the Hebrew does: does it read the way your team intends, or does it need a footnote?',
    others: 'WEB: Let’s make man in our image · BSB: Let Us make man in Our image',
  },
  {
    kind: 'meaning',
    id: 'meaning-control-28',
    verse: 28,
    lens: 'Naturalness',
    mark: 'make um come undah control',
    question: 'Does “make um come undah control” sound right in this blessing?',
    detail:
      'It can sound as if the earth were dangerous or out of control. The Hebrew word means to subdue or to take charge of. “Take charge of um” may read more naturally.',
    others: 'WEB: subdue it · BSB: subdue it · GNT: bring it under your control',
    suggestion: {
      from: 'make um come undah control',
      to: 'take charge of um',
      label: 'Use “take charge of um”',
    },
  },
];

const KIND_ORDER: Record<CheckingResult['kind'], number> = { basic: 0, meaning: 1 };

/** Every result the bet can show, in reading order: a verse's Basic findings before its questions. */
export const ALL_RESULTS: readonly CheckingResult[] = [
  ...BASIC_FINDINGS,
  ...MEANING_QUESTIONS,
].sort((a, b) => a.verse - b.verse || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);

export function resultById(id: string): CheckingResult | undefined {
  return (
    ALL_RESULTS.find((result) => result.id === id) ??
    OTHER_CHAPTER_FINDINGS.find((result) => result.id === id)
  );
}

/** The chapter a result is in, when it is not Genesis 1. */
export function resultPlace(result: CheckingResult) {
  return result.kind === 'basic' ? result.place : undefined;
}

/** "GEN 1:3", or "EXO 1:17" for a result in another chapter. */
export function resultRef(result: CheckingResult): string {
  const place = resultPlace(result);
  return place ? `${place.book} ${place.chapter}:${result.verse}` : verseRef(result.verse);
}

/** A gap in the Basic checks setup that the Assistant could not fill from the text. */
export type SetupIssue = {
  id: string;
  topic: ConfigureSectionId;
  /** The check that waits until the issue is decided. */
  waitingCheck: BasicCheckId;
  question: string;
  detail: string;
  options: readonly { id: string; label: string; summary: string }[];
};

export const SETUP_ISSUES: readonly SetupIssue[] = [
  {
    id: 'numbers-separators',
    topic: 'numbers',
    waitingCheck: 'Numbers',
    question: 'How does your team write large numbers and decimals?',
    detail:
      'Genesis 1 has no numbers with separators yet, so the Assistant can’t tell from your text. Numbers waits until this is decided.',
    options: [
      {
        id: 'comma-thousands',
        label: '10,000 and 2.5',
        summary: 'Thousands separator “,” · Decimal point “.”',
      },
      {
        id: 'point-thousands',
        label: '10.000 and 2,5',
        summary: 'Thousands separator “.” · Decimal point “,”',
      },
      {
        id: 'space-thousands',
        label: '10 000 and 2,5',
        summary: 'Thousands separator (space) · Decimal point “,”',
      },
    ],
  },
];
