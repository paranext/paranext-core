/**
 * Search and replace over the Find bet's sample chapter, with the real Find web view's filters
 * (`extensions/src/platform-scripture/src/find/find-filters.component.tsx`): match boundaries,
 * match case, ignore whitespace differences and regex.
 */

/** Where a match may start and end relative to words, as the real Find's "Match boundaries". */
export type WordRestriction = 'none' | 'wholeWord' | 'startOfWord' | 'endOfWord';

/** The filters that change what this sample's search finds. */
export type FindSearchOptions = {
  shouldMatchCase: boolean;
  wordRestriction: WordRestriction;
  ignoreWhitespaceDifferences: boolean;
  isRegexAllowed: boolean;
};

/** What a find result covers in one verse: its offsets in that verse's text. */
export type VersePart = { verse: number; start: number; end: number };

export type FindMatch = {
  cardId: string;
  /** Offset of the match in the chapter joined with a space between verses. */
  from: number;
  /** The matched text, as it reads in the joined chapter. */
  text: string;
  /** The regex's capture groups, for `$1`-style references in a regex replacement. */
  captures: readonly (string | undefined)[];
  /** One part, or one per verse when the match runs across a verse boundary. */
  parts: VersePart[];
};

export type FindSearchResult = { matches: FindMatch[]; isInvalidPattern: boolean };

const WORD_CHAR = '[\\p{L}\\p{N}]';

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The search as a regex, or `undefined` when regex mode is on and the pattern does not compile. */
function buildSearchRegex(query: string, options: FindSearchOptions): RegExp | undefined {
  let source = options.isRegexAllowed ? query : escapeRegex(query);
  // As in the real Find, whitespace flexibility applies to a literal search only.
  if (!options.isRegexAllowed && options.ignoreWhitespaceDifferences)
    source = source.replace(/\s+/g, '\\s+');
  const before = `(?<!${WORD_CHAR})`;
  const after = `(?!${WORD_CHAR})`;
  const bounded = {
    none: `(?:${source})`,
    wholeWord: `${before}(?:${source})${after}`,
    startOfWord: `${before}(?:${source})`,
    endOfWord: `(?:${source})${after}`,
  }[options.wordRestriction];
  try {
    return new RegExp(bounded, options.shouldMatchCase ? 'gu' : 'giu');
  } catch {
    return undefined;
  }
}

/** Splits a match in the joined chapter into the part it covers in each verse. */
function partsOfMatch(
  verses: readonly string[],
  verseStarts: readonly number[],
  from: number,
  to: number,
): VersePart[] {
  const parts: VersePart[] = [];
  verses.forEach((text, index) => {
    const verseStart = verseStarts[index];
    const start = Math.max(from, verseStart) - verseStart;
    const end = Math.min(to, verseStart + text.length) - verseStart;
    if (end > start) parts.push({ verse: index + 1, start, end });
  });
  return parts;
}

/**
 * Searches the chapter as one string, verses joined by a space, so a match can run across a verse
 * boundary the way it reads in the editor. `searchKey` goes into each card id, so a card from an
 * earlier search never matches a new one.
 */
export function findMatches(
  verses: readonly string[],
  query: string,
  options: FindSearchOptions,
  searchKey: string,
): FindSearchResult {
  if (!query.trim()) return { matches: [], isInvalidPattern: false };
  const regex = buildSearchRegex(query, options);
  if (!regex) return { matches: [], isInvalidPattern: true };

  const verseStarts: number[] = [];
  let joined = '';
  verses.forEach((text, index) => {
    if (index > 0) joined += ' ';
    verseStarts.push(joined.length);
    joined += text;
  });

  const matches: FindMatch[] = [];
  [...joined.matchAll(regex)].forEach((match) => {
    // A pattern that can match nothing (such as `a*`) finds empty runs nobody could see or replace.
    if (!match[0]) return;
    const from = match.index;
    const parts = partsOfMatch(verses, verseStarts, from, from + match[0].length);
    if (parts.length === 0) return;
    matches.push({
      cardId: `${searchKey}@${from}`,
      from,
      text: match[0],
      captures: [...match],
      parts,
    });
  });
  return { matches, isInvalidPattern: false };
}

/** Adapts the replacement's case to the match's: god → lord, GOD → LORD, God → Lord. */
function withCaseOf(matched: string, replacement: string): string {
  const hasLetters = /\p{L}/u.test(matched);
  if (hasLetters && matched === matched.toUpperCase() && matched.length > 1)
    return replacement.toUpperCase();
  const first = matched.charAt(0);
  if (first !== first.toLowerCase())
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  return replacement;
}

export type ReplaceOptions = {
  replaceTerm: string;
  isRegexAllowed: boolean;
  preserveCase: boolean;
};

/** The text a match is replaced with: `$1`, `$&` and `$$` expand in regex mode. */
export function replacementFor(match: FindMatch, options: ReplaceOptions): string {
  const expanded = options.isRegexAllowed
    ? options.replaceTerm.replace(/\$(\$|&|\d{1,2})/g, (whole, token: string) => {
        if (token === '$') return '$';
        if (token === '&') return match.text;
        return match.captures[Number(token)] ?? whole;
      })
    : options.replaceTerm;
  return options.preserveCase ? withCaseOf(match.text, expanded) : expanded;
}

/**
 * The chapter's verses with each match replaced. A match that runs across a verse boundary puts the
 * replacement in its first verse and removes its text from the following ones.
 */
export function applyReplacements(
  verses: readonly string[],
  matches: readonly FindMatch[],
  options: ReplaceOptions,
): string[] {
  const editsByVerse = new Map<number, { start: number; end: number; text: string }[]>();
  matches.forEach((match) => {
    const replacement = replacementFor(match, options);
    match.parts.forEach((part, index) => {
      const edits = editsByVerse.get(part.verse) ?? [];
      edits.push({ start: part.start, end: part.end, text: index === 0 ? replacement : '' });
      editsByVerse.set(part.verse, edits);
    });
  });
  return verses.map((text, index) => {
    const edits = editsByVerse.get(index + 1);
    if (!edits) return text;
    // From the end of the verse back, so each edit's offsets still hold when it is applied.
    return [...edits]
      .sort((a, b) => b.start - a.start)
      .reduce(
        (result, edit) => result.slice(0, edit.start) + edit.text + result.slice(edit.end),
        text,
      );
  });
}
