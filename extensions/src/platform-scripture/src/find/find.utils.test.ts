import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { newPlatformError, SEARCH_WHITESPACE_GROUP_PREFIX } from 'platform-bible-utils';
import { FindJobStatusReport, FindOptions, ReplaceOutcome } from 'platform-scripture';
import {
  CharacterCategorizer,
  FIND_AVAILABLE_SCOPES,
  MAX_CONSECUTIVE_POLL_MISSES,
  OpenScrollGroupTab,
  applyPreserveCase,
  armBoundedWait,
  buildReplacedAllMessage,
  buildSearchRegex,
  buildSkippedMatchMessage,
  buildUndoPartlyFailedMessage,
  buildWordEdgeTests,
  callControllerSafely,
  classifyPollAttempt,
  gateStartSearch,
  getChangedResults,
  isDifferentProjectSelection,
  isFindQueryValid,
  isScopeBlockedByExtraMaterial,
  isSimpleInterfaceMode,
  nextPollMissState,
  prunePresentBookIds,
  resolveGoToResultTarget,
  resolveScrollGroupForPickedProject,
  resolveSelectedProjectScrollGroup,
  resolveTargetEditorWebViewId,
  resolveTargetTabWebViewId,
  selectWrittenBookSnapshots,
  shouldSearchAgainAfterReplaceAll,
  shouldClearResultsForInvalidQuery,
} from './find.utils';

/** Default character categorizer matching the project-settings defaults used in production */
const DEFAULT_CATEGORIZER: CharacterCategorizer = {
  baseCharacterClassRegex: '\\p{Lu}\\p{Ll}\\p{Lt}\\p{Lo}\\p{Cn}',
  diacriticCharacterClassRegex: '\\p{Mn}\\p{Mc}\\p{Lm}',
  wordMedialCharacterRegex: '',
  wordBreakRegex: '\\s+',
  allowInvisibleCharacters: false,
};

function matchAll(regex: RegExp, text: string): string[] {
  return [...text.matchAll(regex)].map((m) => m[0]);
}

describe('applyPreserveCase', () => {
  it('returns ALL CAPS replacement when matched text is all-caps', () => {
    expect(applyPreserveCase('HELLO', 'world')).toBe('WORLD');
  });

  it('returns Title Case replacement when matched text starts with a capital', () => {
    expect(applyPreserveCase('Hello', 'world')).toBe('World');
  });

  it('returns replacement as-is when matched text is lowercase', () => {
    expect(applyPreserveCase('hello', 'world')).toBe('world');
  });

  it('returns replacement as-is when matched text is mixed case (neither all-caps nor title-case)', () => {
    expect(applyPreserveCase('hEllo', 'world')).toBe('world');
  });

  it('returns replacement unchanged when replacementText is empty', () => {
    expect(applyPreserveCase('HELLO', '')).toBe('');
  });

  it('returns replacement unchanged when matchedText is empty', () => {
    expect(applyPreserveCase('', 'world')).toBe('world');
  });

  it('does not treat a string of digits as all-caps (no case distinction)', () => {
    // "123" toUpperCase === "123" and toLowerCase === "123", so the all-caps branch
    // requires matchedText !== matchedText.toLowerCase() — digits should pass through
    expect(applyPreserveCase('123', 'replacement')).toBe('replacement');
  });

  it('does not treat a punctuation-only match as all-caps', () => {
    expect(applyPreserveCase('!!!', 'world')).toBe('world');
  });

  it('title-cases a multi-word replacement when match starts with a capital', () => {
    expect(applyPreserveCase('Hello', 'foo bar')).toBe('Foo bar');
  });

  it('upper-cases a multi-word replacement when match is all-caps', () => {
    expect(applyPreserveCase('FOO BAR', 'hello world')).toBe('HELLO WORLD');
  });

  it('upper-cases only the text of a replacement holding markers', () => {
    expect(applyPreserveCase('ABRAHAM. ABRAHAM', 'Abram. \\p \\v 2 Abram')).toBe(
      'ABRAM. \\p \\v 2 ABRAM',
    );
  });

  it('leaves a verse letter, a closer, and an attribute as typed', () => {
    expect(applyPreserveCase('LORD', '\\v 2a \\w lord|lemma="adon"\\w* x')).toBe(
      '\\v 2a \\w LORD|lemma="adon"\\w* X',
    );
  });

  it('title-cases the first text of a replacement that starts with a marker', () => {
    expect(applyPreserveCase('Lord', '\\nd lord\\nd* god')).toBe('\\nd Lord\\nd* god');
  });

  // Adlam's letters are outside the Basic Multilingual Plane, so each is two UTF-16 code units
  describe('in a cased script outside the Basic Multilingual Plane', () => {
    const CAPITAL_ALIF = '\u{1E900}';
    const CAPITAL_DAALI = '\u{1E901}';
    const SMALL_ALIF = '\u{1E922}';
    const SMALL_DAALI = '\u{1E923}';

    it('title-cases the replacement when the match starts with a capital', () => {
      expect(applyPreserveCase(`${CAPITAL_ALIF}${SMALL_ALIF}`, `${SMALL_DAALI}${SMALL_ALIF}`)).toBe(
        `${CAPITAL_DAALI}${SMALL_ALIF}`,
      );
    });

    it('upper-cases the replacement when the match is all capitals', () => {
      expect(
        applyPreserveCase(`${CAPITAL_ALIF}${CAPITAL_DAALI}`, `${SMALL_DAALI}${SMALL_ALIF}`),
      ).toBe(`${CAPITAL_DAALI}${CAPITAL_ALIF}`);
    });

    it('leaves the replacement as typed when the match starts with a small letter', () => {
      expect(applyPreserveCase(`${SMALL_ALIF}${CAPITAL_ALIF}`, `${SMALL_DAALI}${SMALL_ALIF}`)).toBe(
        `${SMALL_DAALI}${SMALL_ALIF}`,
      );
    });
  });
});

describe('isSimpleInterfaceMode', () => {
  it('returns false for the definitive power mode so replace stays available', () => {
    expect(isSimpleInterfaceMode('power')).toBe(false);
  });

  it('returns true for simple mode so the replace toggle is hidden', () => {
    expect(isSimpleInterfaceMode('simple')).toBe(true);
  });

  it('fails safe to simple (true) when the setting is a PlatformError (loading/errored)', () => {
    expect(isSimpleInterfaceMode(newPlatformError('interface mode unavailable'))).toBe(true);
  });
});

describe('buildSearchRegex – regex mode (useRegex)', () => {
  it('passes special characters through as-is without escaping them', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: '[aeiou]+',
        caseInsensitive: false,
        wordRestriction: 'none',
        useRegex: true,
      },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'hello world')).toEqual(['e', 'o', 'o']);
  });

  it('applies the case-insensitive flag in regex mode when caseInsensitive is true', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: 'hello',
        caseInsensitive: true,
        wordRestriction: 'none',
        useRegex: true,
      },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'Hello HELLO hello')).toEqual(['Hello', 'HELLO', 'hello']);
  });

  it('does not apply ignoreDiacritics when useRegex is true (user pattern used as-is)', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: 'e',
        caseInsensitive: false,
        wordRestriction: 'none',
        useRegex: true,
        ignoreDiacritics: true,
      },
      DEFAULT_CATEGORIZER,
    );
    // In regex mode, ignoreDiacritics is not applied — only the base 'e' is matched,
    // not the full NFD sequence 'e\u0301'. Use 'abc' as surrounding text to avoid a
    // second 'e' that would inflate the match count.
    expect(matchAll(regex, 'e\u0301 abc')).toEqual(['e']);
  });

  it('supports regex groups and alternation in the search string', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: 'son (of|the)',
        caseInsensitive: false,
        wordRestriction: 'none',
        useRegex: true,
      },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'son of David son the father')).toEqual(['son of', 'son the']);
  });
});

describe('buildSearchRegex – ignoreDiacritics', () => {
  it('extends the match to include a combining diacritic after the base character', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: 'e',
        caseInsensitive: false,
        wordRestriction: 'none',
        ignoreDiacritics: true,
      },
      DEFAULT_CATEGORIZER,
    );
    // 'e\u0301' is the NFD-encoded form of 'é' — the regex should consume the combining mark
    expect(matchAll(regex, 'e\u0301')).toEqual(['e\u0301']);
  });

  it('does not extend the match to a combining diacritic when ignoreDiacritics is false', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: 'e',
        caseInsensitive: false,
        wordRestriction: 'none',
        ignoreDiacritics: false,
      },
      DEFAULT_CATEGORIZER,
    );
    // Without ignoreDiacritics, the match is exactly 'e' — the combining mark is left over
    expect(matchAll(regex, 'e\u0301')).toEqual(['e']);
  });

  it('skips diacritics in the search string so an accented search term matches plain text', () => {
    // NFC 'é' (U+00E9) decomposes to 'e' + combining acute in NFD; the combining mark is
    // stripped from the search pattern, leaving a pattern that matches bare 'cafe'
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: 'caf\u00e9',
        caseInsensitive: false,
        wordRestriction: 'none',
        ignoreDiacritics: true,
      },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'cafe')).toEqual(['cafe']);
  });
});

describe('buildSearchRegex – ignoreWhitespaceDifferences', () => {
  it('matches when the search has more spaces than the text', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: 'hello  world',
        caseInsensitive: false,
        wordRestriction: 'none',
        ignoreWhitespaceDifferences: true,
      },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'hello world')).toEqual(['hello world']);
  });

  it('matches a non-breaking space in the text when the search term has a regular space', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: 'hello world',
        caseInsensitive: false,
        wordRestriction: 'none',
        ignoreWhitespaceDifferences: true,
      },
      DEFAULT_CATEGORIZER,
    );
    // \u00a0 is NBSP, which is in the selectable whitespace character class
    expect(matchAll(regex, 'hello\u00a0world')).toEqual(['hello\u00a0world']);
  });

  it('requires an exact space match when ignoreWhitespaceDifferences is false', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: 'hello world',
        caseInsensitive: false,
        wordRestriction: 'none',
        ignoreWhitespaceDifferences: false,
      },
      DEFAULT_CATEGORIZER,
    );
    // 'hello  world' has two spaces, but the pattern is 'hello world' (one space) — no match
    expect(matchAll(regex, 'hello  world')).toEqual([]);
  });
});

describe('buildSearchRegex – CJK single-character words', () => {
  it('matches a CJK character inside a word even with wholeWord restriction', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: '\u4e2d', // '中', code point 0x4E2D — in single-char-word range
        caseInsensitive: false,
        wordRestriction: 'wholeWord',
      },
      DEFAULT_CATEGORIZER,
    );
    // Single-character-word scripts bypass word-boundary assertions entirely
    expect(matchAll(regex, 'test\u4e2dtest')).toEqual(['\u4e2d']);
  });

  it('matches a Hiragana character inside a word even with startOfWord restriction', () => {
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: '\u3042', // 'あ', Hiragana — in single-char-word range
        caseInsensitive: false,
        wordRestriction: 'startOfWord',
      },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'test\u3042test')).toEqual(['\u3042']);
  });
});

describe('buildSearchRegex – word restrictions', () => {
  it('does not match a substring embedded inside a longer word when wholeWord is set', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'he', caseInsensitive: false, wordRestriction: 'wholeWord' },
      DEFAULT_CATEGORIZER,
    );
    // 'he' inside 'them' (he-m) and inside 'the' (t-he) must not match
    expect(matchAll(regex, 'them the')).toEqual([]);
  });

  it('matches a standalone word when wholeWord is set', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'he', caseInsensitive: false, wordRestriction: 'wholeWord' },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'he said he would')).toEqual(['he', 'he']);
  });

  it('matches the term at the start of a word when startOfWord is set', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'pre', caseInsensitive: false, wordRestriction: 'startOfWord' },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'preview preview')).toEqual(['pre', 'pre']);
  });

  it('does not match when the term appears only at the end of a word and startOfWord is set', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'ting', caseInsensitive: false, wordRestriction: 'startOfWord' },
      DEFAULT_CATEGORIZER,
    );
    // 'ting' is at the end of 'testing', not the start
    expect(matchAll(regex, 'testing')).toEqual([]);
  });

  it('matches the term at the end of a word when endOfWord is set', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'ing', caseInsensitive: false, wordRestriction: 'endOfWord' },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'testing running')).toEqual(['ing', 'ing']);
  });

  it('does not match when the term appears only at the start of a word and endOfWord is set', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'pre', caseInsensitive: false, wordRestriction: 'endOfWord' },
      DEFAULT_CATEGORIZER,
    );
    // 'pre' is at the start of 'preview', not the end
    expect(matchAll(regex, 'preview')).toEqual([]);
  });
});

describe('buildUndoPartlyFailedMessage', () => {
  const STRINGS = {
    '%webView_find_replace_undoPartlyFailedMessage%':
      "Couldn't undo the replacement in {books}. Those books still have the new text.",
    '%webView_find_replace_undoPartlyFailedOneBookMessage%':
      "Couldn't undo the replacement in {book}. That book still has the new text.",
  };
  const BOOKS = new Map([
    ['MRK', { localizedId: 'MRK', localizedName: 'Mark' }],
    ['RUT', { localizedId: 'RUT', localizedName: 'Ruth' }],
    ['JON', { localizedId: 'JON', localizedName: 'Jonah' }],
  ]);

  it('names one book in the singular message', () => {
    expect(buildUndoPartlyFailedMessage(['RUT'], STRINGS, BOOKS, ['en'])).toBe(
      "Couldn't undo the replacement in Ruth. That book still has the new text.",
    );
  });

  it('names two books joined as a list in the interface language', () => {
    expect(buildUndoPartlyFailedMessage(['MRK', 'RUT'], STRINGS, BOOKS, ['en'])).toBe(
      "Couldn't undo the replacement in Mark and Ruth. Those books still have the new text.",
    );
  });

  it('names three books joined as a list in the interface language', () => {
    expect(buildUndoPartlyFailedMessage(['MRK', 'RUT', 'JON'], STRINGS, BOOKS, ['en'])).toBe(
      "Couldn't undo the replacement in Mark, Ruth, and Jonah. Those books still have the new text.",
    );
  });

  it('joins the list as the interface language does', () => {
    expect(buildUndoPartlyFailedMessage(['MRK', 'RUT'], STRINGS, BOOKS, ['es'])).toContain(
      'Mark y Ruth',
    );
  });

  it('names a book as a result card does when it has no localized name', () => {
    expect(buildUndoPartlyFailedMessage(['EXO'], STRINGS, BOOKS, ['en'])).toContain(
      'replacement in EXO.',
    );
  });

  it('still joins the list when the interface language is not a valid locale', () => {
    const message = buildUndoPartlyFailedMessage(['MRK', 'RUT'], STRINGS, BOOKS, ['not a locale']);
    expect(message).toContain('Mark');
    expect(message).toContain('Ruth');
    expect(message).not.toContain('{books}');
  });
});

describe('buildSkippedMatchMessage', () => {
  const STRINGS = {
    '%webView_find_replace_skippedOneEndedMarker%': 'one-ended {reference} ("{text}")',
    '%webView_find_replace_skippedChapterMarker%': 'chapter {reference} ("{text}")',
    '%webView_find_replace_skippedStructureProtected%': 'structure {reference} ("{text}")',
  };
  const verseRef = { book: 'GEN', chapterNum: 1, verseNum: 3 };
  const result = { text: 'Lord God', start: { verseRef } };
  const BOOKS = new Map([['GEN', { localizedId: 'GÉN', localizedName: 'Génesis' }]]);

  it.each([
    ['oneEndedMarker', 'one-ended Génesis 1:3 ("Lord God")'],
    ['chapterMarker', 'chapter Génesis 1:3 ("Lord God")'],
    ['structureProtected', 'structure Génesis 1:3 ("Lord God")'],
  ] as const)('says where and what for %s', (action, expected) => {
    expect(buildSkippedMatchMessage(action, result, STRINGS, BOOKS)).toBe(expected);
  });

  it('uses the verse as written when the reference has one', () => {
    const start = { verseRef: { ...verseRef, verse: '3-4' } };
    expect(buildSkippedMatchMessage('chapterMarker', { ...result, start }, STRINGS, BOOKS)).toBe(
      'chapter Génesis 1:3-4 ("Lord God")',
    );
  });

  it('falls back to the book ID for a book with no localized data', () => {
    expect(buildSkippedMatchMessage('chapterMarker', result, STRINGS, new Map())).toBe(
      'chapter GEN 1:3 ("Lord God")',
    );
  });
});

describe('buildWordEdgeTests', () => {
  const options = (searchString: string, wordRestriction: FindOptions['wordRestriction']) => ({
    searchString,
    wordRestriction,
  });

  it('tests both ends of a whole word', () => {
    const { start, end } = buildWordEdgeTests(options('Isaac', 'wholeWord'), DEFAULT_CATEGORIZER);
    expect(start).toBeDefined();
    expect(end).toBeDefined();
  });

  it('tests only the start for startOfWord, and only the end for endOfWord', () => {
    expect(
      buildWordEdgeTests(options('a', 'startOfWord'), DEFAULT_CATEGORIZER).end,
    ).toBeUndefined();
    expect(
      buildWordEdgeTests(options('a', 'endOfWord'), DEFAULT_CATEGORIZER).start,
    ).toBeUndefined();
  });

  it('tests nothing with no word restriction', () => {
    expect(buildWordEdgeTests(options('a', 'none'), DEFAULT_CATEGORIZER)).toEqual({});
    expect(buildWordEdgeTests(options('a', undefined), DEFAULT_CATEGORIZER)).toEqual({});
  });

  it('tests nothing for a script that does not delimit words with spaces', () => {
    expect(buildWordEdgeTests(options('神', 'wholeWord'), DEFAULT_CATEGORIZER)).toEqual({});
  });

  it('builds tests that agree with the lookarounds the regex would carry', () => {
    const { end } = buildWordEdgeTests(options('Isaac', 'wholeWord'), DEFAULT_CATEGORIZER);
    if (!end) throw new Error('Expected an end test');
    const inWord = new RegExp(end.source, 'uy');
    inWord.lastIndex = 5;
    expect(inWord.test('IsaacAnd')).toBe(false);
    const atWordEnd = new RegExp(end.source, 'uy');
    atWordEnd.lastIndex = 5;
    expect(atWordEnd.test('Isaac And')).toBe(true);
  });

  it('leaves the assertions out of a regex told not to carry them, and keeps its flags', () => {
    const findOptions: FindOptions = {
      searchString: 'Isaac',
      scope: [{ bookId: 'GEN' }],
      caseInsensitive: false,
      wordRestriction: 'wholeWord',
    };
    const asserted = buildSearchRegex(findOptions, DEFAULT_CATEGORIZER);
    const unasserted = buildSearchRegex(findOptions, DEFAULT_CATEGORIZER, false);

    expect('xIsaacx'.match(asserted)).toBeNull();
    expect('xIsaacx'.match(unasserted)).not.toBeNull();
    expect(unasserted.flags).toBe(asserted.flags);
  });
});

describe('buildSearchRegex – trailing space', () => {
  it('matches a word followed by a space', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'the ', caseInsensitive: true, wordRestriction: 'none' },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'the book of the genealogy')).toEqual(['the ', 'the ']);
  });

  it('does not match a word followed by punctuation instead of a space', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'word ', caseInsensitive: false, wordRestriction: 'none' },
      DEFAULT_CATEGORIZER,
    );
    // "word," has a comma, not a space — must not match
    expect(matchAll(regex, 'This is a word, and another word.')).toEqual([]);
  });

  it('does not match a word at the end of text when trailing space is required', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'word ', caseInsensitive: false, wordRestriction: 'none' },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'the last word')).toEqual([]);
  });

  it('matches the word only at positions actually followed by a space', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'son ', caseInsensitive: false, wordRestriction: 'none' },
      DEFAULT_CATEGORIZER,
    );
    // "son of David" → "son " matches; "son of Abraham." → "son " matches;
    // "son." never appears so only space-followed occurrences should appear
    const matches = matchAll(regex, 'the son of David, the son of Abraham.');
    expect(matches).toEqual(['son ', 'son ']);
  });

  it('does not match a word followed by a comma even when that word also appears with a space elsewhere', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'father ', caseInsensitive: false, wordRestriction: 'none' },
      DEFAULT_CATEGORIZER,
    );
    // "father," should not be matched; "father of" should be matched
    const text = 'the father of Isaac, and the father, said';
    const matches = matchAll(regex, text);
    expect(matches).toEqual(['father ']);
    expect(matches).not.toContain('father,');
  });

  it('is case-insensitive when requested and still requires the trailing space', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'The ', caseInsensitive: true, wordRestriction: 'none' },
      DEFAULT_CATEGORIZER,
    );
    const matches = matchAll(regex, 'the book of The genealogy');
    expect(matches.length).toBe(2);
    matches.forEach((m) => expect(m).toMatch(/ $/));
  });

  it('trailing space does not match a trailing period', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: 'Abraham ', caseInsensitive: false, wordRestriction: 'none' },
      DEFAULT_CATEGORIZER,
    );
    // "Abraham." ends the sentence — no space follows
    expect(matchAll(regex, 'the son of Abraham.')).toEqual([]);
  });
});

describe('buildSearchRegex – leading space', () => {
  it('does not match a word when no whitespace precedes it', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: ' Abraham', caseInsensitive: false, wordRestriction: 'none' },
      DEFAULT_CATEGORIZER,
    );
    // "Abraham" here is not preceded by whitespace — must not match
    expect(matchAll(regex, 'Abraham begot Isaac')).toEqual([]);
  });

  it('matches a word only where whitespace actually precedes it', () => {
    const regex = buildSearchRegex(
      { scope: [], searchString: ' Isaac', caseInsensitive: false, wordRestriction: 'none' },
      DEFAULT_CATEGORIZER,
    );
    expect(matchAll(regex, 'Isaac begot Isaac')).toEqual([' Isaac']);
  });

  it('keeps a leading whitespace run mandatory when only a stripped diacritic precedes it', () => {
    // A search string opening with a bare combining mark, once ignoreDiacritics normalizes and
    // strips it, leaves only the leading space before "a" — the space must stay a leading run
    // (mandatory), not be reclassified as interior just because a code point preceded it.
    const regex = buildSearchRegex(
      {
        scope: [],
        searchString: '́ a',
        caseInsensitive: false,
        wordRestriction: 'none',
        ignoreDiacritics: true,
      },
      DEFAULT_CATEGORIZER,
    );
    expect(regex.source).not.toContain('(?<ws');
    expect('a'.match(regex)).toBeNull();
  });
});

describe('nextPollMissState', () => {
  it('does not exceed the retry limit on the first miss', () => {
    const result = nextPollMissState(0);
    expect(result).toEqual({ consecutiveMisses: 1, hasExceededRetryLimit: false });
  });

  it('increments the miss count on each successive call', () => {
    expect(nextPollMissState(1)).toEqual({ consecutiveMisses: 2, hasExceededRetryLimit: false });
    expect(nextPollMissState(2)).toEqual({ consecutiveMisses: 3, hasExceededRetryLimit: false });
  });

  it('has not exceeded the retry limit one miss below the threshold', () => {
    const result = nextPollMissState(MAX_CONSECUTIVE_POLL_MISSES - 2);
    expect(result.consecutiveMisses).toBe(MAX_CONSECUTIVE_POLL_MISSES - 1);
    expect(result.hasExceededRetryLimit).toBe(false);
  });

  it('exceeds the retry limit once the miss count reaches the threshold', () => {
    const result = nextPollMissState(MAX_CONSECUTIVE_POLL_MISSES - 1);
    expect(result.consecutiveMisses).toBe(MAX_CONSECUTIVE_POLL_MISSES);
    expect(result.hasExceededRetryLimit).toBe(true);
  });
});

const FAKE_UPDATE: FindJobStatusReport = {
  jobId: 'job-1',
  status: 'running',
  percentComplete: 50,
  totalResultsCount: 3,
  totalExecutionTimeMs: 100,
};

describe('classifyPollAttempt', () => {
  it('classifies as noActiveJob without calling getUpdate, regardless of what it would return', async () => {
    const getUpdate = vi.fn(async () => FAKE_UPDATE);
    const outcome = await classifyPollAttempt({
      hasActiveJob: false,
      getUpdate,
      consecutiveMisses: 0,
    });
    expect(outcome).toEqual({ kind: 'noActiveJob' });
    expect(getUpdate).not.toHaveBeenCalled();
  });

  it('classifies as update when there is an active job and getUpdate resolves a report', async () => {
    const outcome = await classifyPollAttempt({
      hasActiveJob: true,
      getUpdate: async () => FAKE_UPDATE,
      consecutiveMisses: 3,
    });
    expect(outcome).toEqual({ kind: 'update', update: FAKE_UPDATE });
  });

  it('classifies as a miss — not noActiveJob — when there IS an active job but getUpdate resolves undefined', async () => {
    // Regression: a prior version conflated "no job to poll for" with "have a job, couldn't get an
    // update", which caused a false "search interrupted" error on every ordinary new search.
    const outcome = await classifyPollAttempt({
      hasActiveJob: true,
      getUpdate: async () => undefined,
      consecutiveMisses: 0,
    });
    expect(outcome).toEqual({ kind: 'miss', consecutiveMisses: 1, hasExceededRetryLimit: false });
  });

  it('reports hasExceededRetryLimit once consecutiveMisses reaches the threshold', async () => {
    const outcome = await classifyPollAttempt({
      hasActiveJob: true,
      getUpdate: async () => undefined,
      consecutiveMisses: MAX_CONSECUTIVE_POLL_MISSES - 1,
    });
    expect(outcome).toEqual({
      kind: 'miss',
      consecutiveMisses: MAX_CONSECUTIVE_POLL_MISSES,
      hasExceededRetryLimit: true,
    });
  });
});

describe('armBoundedWait', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('fires the callback once the delay elapses', () => {
    const onTimeout = vi.fn();
    armBoundedWait(onTimeout, 5000);
    expect(onTimeout).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(onTimeout).toHaveBeenCalledOnce();
  });

  it('does not fire the callback if cleared before the delay elapses', () => {
    const onTimeout = vi.fn();
    const { clear } = armBoundedWait(onTimeout, 5000);
    vi.advanceTimersByTime(4000);
    clear();
    vi.advanceTimersByTime(10_000);
    expect(onTimeout).not.toHaveBeenCalled();
  });
});

describe('isFindQueryValid', () => {
  it('is false for an empty (or whitespace-only) search term regardless of scope', () => {
    expect(
      isFindQueryValid({
        searchTerm: '',
        scope: 'book',
        selectedBookIds: [],
        currentBookId: 'GEN',
      }),
    ).toBe(false);
    expect(
      isFindQueryValid({
        searchTerm: '   ',
        scope: 'chapter',
        selectedBookIds: [],
        currentBookId: 'GEN',
      }),
    ).toBe(false);
  });

  it('is true for a non-empty term in the chapter/book scopes, which need no book selection', () => {
    expect(
      isFindQueryValid({
        searchTerm: 'God',
        scope: 'chapter',
        selectedBookIds: [],
        currentBookId: 'GEN',
      }),
    ).toBe(true);
    expect(
      isFindQueryValid({
        searchTerm: 'God',
        scope: 'book',
        selectedBookIds: [],
        currentBookId: 'GEN',
      }),
    ).toBe(true);
  });

  it('is false for the selectedBooks scope with no books selected, even with a non-empty term', () => {
    expect(
      isFindQueryValid({
        searchTerm: 'God',
        scope: 'selectedBooks',
        selectedBookIds: [],
        currentBookId: 'GEN',
      }),
    ).toBe(false);
  });

  it('is true for the selectedBooks scope once at least one book is selected', () => {
    expect(
      isFindQueryValid({
        searchTerm: 'God',
        scope: 'selectedBooks',
        selectedBookIds: ['GEN'],
        currentBookId: 'GEN',
      }),
    ).toBe(true);
  });

  // Find cannot search extra material, and these two scopes resolve to the current reference's
  // book rather than to the (already-filtered) book list, so this is the only thing stopping them.
  it.each(['book', 'chapter'] as const)(
    'is false for the %s scope while the current reference is in extra material',
    (scope) => {
      expect(
        isFindQueryValid({ searchTerm: 'God', scope, selectedBookIds: [], currentBookId: 'XXB' }),
      ).toBe(false);
      expect(
        isFindQueryValid({ searchTerm: 'God', scope, selectedBookIds: [], currentBookId: 'GLO' }),
      ).toBe(false);
    },
  );

  // The book picker never offers extra material, so the current reference sitting in it says
  // nothing about the books the user actually chose to search.
  it('is unaffected by a current reference in extra material under the selectedBooks scope', () => {
    expect(
      isFindQueryValid({
        searchTerm: 'God',
        scope: 'selectedBooks',
        selectedBookIds: ['GEN'],
        currentBookId: 'GLO',
      }),
    ).toBe(true);
  });

  // `find.web-view.tsx`'s `findScope` throws on any scope outside FIND_AVAILABLE_SCOPES, so a
  // scope that passed the gate without being offered would fail during render instead of being
  // refused as a query — a worse failure than the one it would be reporting.
  it.each(['verse', 'selectedText'] as const)(
    'is false for the %s scope, which Find does not offer',
    (scope) => {
      expect(
        isFindQueryValid({ searchTerm: 'God', scope, selectedBookIds: [], currentBookId: 'GEN' }),
      ).toBe(false);
    },
  );

  it('rejects exactly the scopes Find does not offer', () => {
    const acceptedScopes = (['verse', 'chapter', 'book', 'selectedBooks', 'selectedText'] as const)
      .filter((scope) =>
        isFindQueryValid({
          searchTerm: 'God',
          scope,
          selectedBookIds: ['GEN'],
          currentBookId: 'GEN',
        }),
      )
      .sort();
    expect(acceptedScopes).toEqual([...FIND_AVAILABLE_SCOPES].sort());
  });

  // A selection restored from a persisted tab is pruned against the project's book list only once
  // that list resolves. Until then it can still hold extra material, and the auto-search on the
  // restore path would otherwise run against it — the reopened bug, by another route.
  it('is false for the selectedBooks scope when every selected book is extra material', () => {
    expect(
      isFindQueryValid({
        searchTerm: 'God',
        scope: 'selectedBooks',
        selectedBookIds: ['GLO', 'FRT'],
        currentBookId: 'GEN',
      }),
    ).toBe(false);
  });

  it('is true for the selectedBooks scope when a searchable book survives alongside extra material', () => {
    expect(
      isFindQueryValid({
        searchTerm: 'God',
        scope: 'selectedBooks',
        selectedBookIds: ['GLO', 'GEN'],
        currentBookId: 'GEN',
      }),
    ).toBe(true);
  });
});

describe('isScopeBlockedByExtraMaterial', () => {
  it.each(['book', 'chapter'] as const)(
    'blocks the %s scope, which resolves to the current reference book, in extra material',
    (scope) => {
      expect(isScopeBlockedByExtraMaterial(scope, 'XXB')).toBe(true);
      expect(isScopeBlockedByExtraMaterial(scope, 'GLO')).toBe(true);
    },
  );

  it.each(['book', 'chapter'] as const)(
    'leaves the %s scope unblocked in a scripture book',
    (scope) => {
      expect(isScopeBlockedByExtraMaterial(scope, 'GEN')).toBe(false);
      expect(isScopeBlockedByExtraMaterial(scope, 'REV')).toBe(false);
    },
  );

  it.each(['selectedBooks', 'verse', 'selectedText'] as const)(
    'never blocks the %s scope, which does not resolve to the current reference book list',
    (scope) => {
      expect(isScopeBlockedByExtraMaterial(scope, 'XXB')).toBe(false);
      expect(isScopeBlockedByExtraMaterial(scope, 'GEN')).toBe(false);
    },
  );
});

describe('gateStartSearch', () => {
  it('runs the search when the query is valid, the PDP is ready, and nothing else is starting', () => {
    expect(
      gateStartSearch({ isSearchQueryValid: true, hasPdp: true, isAlreadyStarting: false }),
    ).toEqual({ action: 'run' });
  });

  it('skips without retry when the query itself is invalid, regardless of PDP readiness', () => {
    expect(
      gateStartSearch({ isSearchQueryValid: false, hasPdp: true, isAlreadyStarting: false }),
    ).toEqual({ action: 'skip', shouldRetryWhenPdpReady: false });
    expect(
      gateStartSearch({ isSearchQueryValid: false, hasPdp: false, isAlreadyStarting: false }),
    ).toEqual({ action: 'skip', shouldRetryWhenPdpReady: false });
  });

  it('skips without retry when a search is already starting', () => {
    expect(
      gateStartSearch({ isSearchQueryValid: true, hasPdp: true, isAlreadyStarting: true }),
    ).toEqual({ action: 'skip', shouldRetryWhenPdpReady: false });
  });

  it('skips WITH retry when the query is valid but the data provider is not ready yet', () => {
    expect(
      gateStartSearch({ isSearchQueryValid: true, hasPdp: false, isAlreadyStarting: false }),
    ).toEqual({ action: 'skip', shouldRetryWhenPdpReady: true });
  });
});

describe('shouldClearResultsForInvalidQuery', () => {
  // THE REGRESSION THIS EXISTS FOR. Emptying the box with the keyboard (select-all + delete, or
  // backspacing) only changes the term: the auto-search that follows is gated off as an invalid
  // query, so the previous search's results stayed on screen with nothing in the box.
  it('clears when the query goes invalid while results are still showing', () => {
    expect(
      shouldClearResultsForInvalidQuery({
        isSearchQueryValid: false,
        hasResults: true,
        searchStatus: 'completed',
      }),
    ).toBe(true);
  });

  it('clears a search still in flight when the query goes invalid', () => {
    expect(
      shouldClearResultsForInvalidQuery({
        isSearchQueryValid: false,
        hasResults: false,
        searchStatus: 'running',
      }),
    ).toBe(true);
  });

  it('does nothing on an invalid query with nothing to clear, so mount does not fire it', () => {
    expect(
      shouldClearResultsForInvalidQuery({
        isSearchQueryValid: false,
        hasResults: false,
        searchStatus: undefined,
      }),
    ).toBe(false);
  });

  it('leaves results alone while the query is still valid', () => {
    expect(
      shouldClearResultsForInvalidQuery({
        isSearchQueryValid: true,
        hasResults: true,
        searchStatus: 'completed',
      }),
    ).toBe(false);
  });
});

/**
 * The two scroll-group resolvers under test, with the Scripture editor's web view type defaulted.
 * That parameter is required in production so the editor preference cannot be silently skipped;
 * defaulting it here keeps each case below about the behaviour it is pinning. Pass it explicitly to
 * vary it.
 */
const EDITOR_WEB_VIEW_TYPE = 'platformScriptureEditor.react';
const resolveSelected = (
  currentProjectId: string,
  currentScrollGroupId: number | undefined,
  openTabs: readonly OpenScrollGroupTab[],
  preferredWebViewId: string | undefined,
  editorWebViewType: string = EDITOR_WEB_VIEW_TYPE,
) =>
  resolveSelectedProjectScrollGroup(
    currentProjectId,
    currentScrollGroupId,
    openTabs,
    preferredWebViewId,
    editorWebViewType,
  );
const resolveForPicked = (
  pickedProjectId: string,
  currentScrollGroupId: number | undefined,
  openTabs: readonly OpenScrollGroupTab[],
  preferredWebViewId: string | undefined,
  editorWebViewType: string = EDITOR_WEB_VIEW_TYPE,
) =>
  resolveScrollGroupForPickedProject(
    pickedProjectId,
    currentScrollGroupId,
    openTabs,
    preferredWebViewId,
    editorWebViewType,
  );

describe('resolveSelectedProjectScrollGroup', () => {
  const tab = (
    projectId: string,
    scrollGroupId: number,
    webViewId: string,
    webViewType = 'platformScriptureEditor.react',
  ): OpenScrollGroupTab => ({
    projectId,
    scrollGroupId,
    webViewId,
    webViewType,
    projectSource: 'container',
  });

  it('keeps the current selection unchanged when its tab is still open', () => {
    const openTabs = [tab('PROJ-A', 0, 'wv-1'), tab('PROJ-B', 1, 'wv-2')];
    expect(resolveSelected('PROJ-A', 0, openTabs, undefined)).toEqual({
      projectId: 'PROJ-A',
      scrollGroupId: 0,
    });
  });

  it('matches the open tab case-insensitively against the current project id', () => {
    const openTabs = [tab('proj-a', 0, 'wv-1')];
    expect(resolveSelected('PROJ-A', 0, openTabs, undefined)).toEqual({
      projectId: 'PROJ-A',
      scrollGroupId: 0,
    });
  });

  it('falls back to another open tab of the same project when the current pair closed', () => {
    const openTabs = [tab('PROJ-A', 1, 'wv-2')];
    expect(resolveSelected('PROJ-A', 0, openTabs, undefined)).toEqual({
      projectId: 'PROJ-A',
      scrollGroupId: 1,
    });
  });

  // The picker lists resources open only in a reference panel, so a panel tab can now win any of
  // the three branches below. Adopting its scroll group while an editor of the same project sits in
  // a different group leaves `resolveTargetEditorWebViewId` with no match, which silently drops the
  // editor's select + highlight on every result click.
  describe('editor preference over reference panels', () => {
    const panel = (projectId: string, scrollGroupId: number, webViewId: string) =>
      tab(projectId, scrollGroupId, webViewId, 'platformScriptureEditor.bibleTexts');

    it('prefers an editor over a panel in the same-project fallback, whatever the order', () => {
      const expected = { projectId: 'PROJ-A', scrollGroupId: 1 };
      const panelTab = panel('PROJ-A', 0, 'wv-panel');
      const editorTab = tab('PROJ-A', 1, 'wv-editor', 'platformScriptureEditor.react');

      expect(
        resolveSelected(
          'PROJ-A',
          2,
          [panelTab, editorTab],
          undefined,
          'platformScriptureEditor.react',
        ),
      ).toEqual(expected);
      expect(
        resolveSelected(
          'PROJ-A',
          2,
          [editorTab, panelTab],
          undefined,
          'platformScriptureEditor.react',
        ),
      ).toEqual(expected);
    });

    it('prefers an editor even when preferredWebViewId names the panel', () => {
      // The panel may well be the tab that opened Find (Ctrl+F from a reference panel), but
      // resolving to it would cost the editor's select + highlight on every later result click.
      const tabs = [
        panel('PROJ-A', 0, 'wv-panel'),
        tab('PROJ-A', 1, 'wv-editor', 'platformScriptureEditor.react'),
      ];
      expect(
        resolveSelected('PROJ-A', 2, tabs, 'wv-panel', 'platformScriptureEditor.react'),
      ).toEqual({ projectId: 'PROJ-A', scrollGroupId: 1 });
    });

    it('honours preferredWebViewId when the project has no editor open', () => {
      const tabs = [panel('PROJ-A', 0, 'wv-panel-1'), panel('PROJ-A', 3, 'wv-panel-2')];
      expect(
        resolveSelected('PROJ-A', 2, tabs, 'wv-panel-2', 'platformScriptureEditor.react'),
      ).toEqual({ projectId: 'PROJ-A', scrollGroupId: 3 });
    });

    it('prefers an editor in the cross-project fallback despite its higher scroll group', () => {
      // Panels are pinned to group 0, so ordering by scroll group alone always picks the panel.
      const tabs = [
        panel('PROJ-B', 0, 'wv-panel'),
        tab('PROJ-C', 2, 'wv-editor', 'platformScriptureEditor.react'),
      ];
      expect(
        resolveSelected('PROJ-A', 0, tabs, undefined, 'platformScriptureEditor.react'),
      ).toEqual({ projectId: 'PROJ-C', scrollGroupId: 2 });
    });

    it('still resolves to a panel when the project has no editor tab open', () => {
      expect(
        resolveSelected(
          'PROJ-A',
          0,
          [panel('PROJ-A', 3, 'wv-panel')],
          undefined,
          'platformScriptureEditor.react',
        ),
      ).toEqual({ projectId: 'PROJ-A', scrollGroupId: 3 });
    });
  });

  it('prefers the tab matching preferredWebViewId over other tabs of the same project', () => {
    const openTabs = [tab('PROJ-A', 1, 'wv-2'), tab('PROJ-A', 2, 'wv-3')];
    expect(resolveSelected('PROJ-A', 0, openTabs, 'wv-3')).toEqual({
      projectId: 'PROJ-A',
      scrollGroupId: 2,
    });
  });

  it('ignores preferredWebViewId when it belongs to a different project', () => {
    const openTabs = [tab('PROJ-A', 1, 'wv-2'), tab('PROJ-B', 2, 'wv-3')];
    expect(resolveSelected('PROJ-A', 0, openTabs, 'wv-3')).toEqual({
      projectId: 'PROJ-A',
      scrollGroupId: 1,
    });
  });

  it('resolves an initial (undefined) scroll group by preferring preferredWebViewId', () => {
    const openTabs = [tab('PROJ-A', 0, 'wv-1'), tab('PROJ-A', 1, 'wv-2')];
    expect(resolveSelected('PROJ-A', undefined, openTabs, 'wv-2')).toEqual({
      projectId: 'PROJ-A',
      scrollGroupId: 1,
    });
  });

  it('falls back to a different project entirely once the current project has no open tabs', () => {
    const openTabs = [tab('PROJ-B', 3, 'wv-9')];
    expect(resolveSelected('PROJ-A', 0, openTabs, undefined)).toEqual({
      projectId: 'PROJ-B',
      scrollGroupId: 3,
    });
  });

  it('returns undefined when no tabs are open anywhere', () => {
    expect(resolveSelected('PROJ-A', 0, [], undefined)).toBeUndefined();
  });

  // `openTabs` arrives in web-view-event arrival order (`[...tabsMap.values()]`), so picking
  // `openTabs[0]` made which project Find fell back to depend on event timing — two sessions with the
  // same tabs open could land on different projects. The fallback is ordered so it cannot drift.
  it('picks the SAME cross-project fallback regardless of the order tabs arrived in', () => {
    const tabs = [tab('PROJ-C', 2, 'wv-c'), tab('PROJ-B', 1, 'wv-b'), tab('PROJ-D', 1, 'wv-d')];
    const expected = { projectId: 'PROJ-B', scrollGroupId: 1 };

    expect(resolveSelected('PROJ-A', 0, tabs, undefined)).toEqual(expected);
    expect(resolveSelected('PROJ-A', 0, [...tabs].reverse(), undefined)).toEqual(expected);
    expect(resolveSelected('PROJ-A', 0, [tabs[2], tabs[0], tabs[1]], undefined)).toEqual(expected);
  });
});

describe('isDifferentProjectSelection', () => {
  it('reports a genuinely different project as a switch', () => {
    expect(isDifferentProjectSelection('PROJ-B', 'PROJ-A')).toBe(true);
  });

  it('reports the same project as NOT a switch', () => {
    expect(isDifferentProjectSelection('PROJ-A', 'PROJ-A')).toBe(false);
  });

  // The regression this guards: `useOpenProjectTabs` reports lowercased ids while canonical ids are
  // UPPERCASE, so the reassignment effect can hand back the same project in different casing. A
  // case-sensitive comparison treated that as a switch, which abandoned the running job, cleared the
  // results the user was reading, and started a second identical search.
  it('does NOT treat a casing-only correction of the same project as a switch', () => {
    expect(isDifferentProjectSelection('WEB', 'web')).toBe(false);
    expect(isDifferentProjectSelection('web', 'WEB')).toBe(false);
    expect(isDifferentProjectSelection('WeB', 'wEb')).toBe(false);
  });

  it('treats the initial selection (no current project) as a switch', () => {
    expect(isDifferentProjectSelection('PROJ-A', undefined)).toBe(true);
  });

  it('treats an empty current project id as a switch', () => {
    expect(isDifferentProjectSelection('PROJ-A', '')).toBe(true);
  });

  it('still distinguishes projects whose ids differ by more than casing', () => {
    expect(isDifferentProjectSelection('web', 'WEBBT')).toBe(true);
  });
});

describe('prunePresentBookIds', () => {
  it('removes books the project does not have', () => {
    expect(prunePresentBookIds(['GEN', 'EXO'], ['GEN', 'LEV', 'EXO'])).toEqual(['GEN', 'EXO']);
  });

  it('returns the ORIGINAL array reference when nothing needs removing', () => {
    // Identity, not just equality: the caller skips recomputation downstream on an unchanged
    // reference, which is what keeps identity-keyed effects from re-firing.
    const selectedBookIds = ['GEN', 'EXO'];
    expect(prunePresentBookIds(['GEN', 'EXO', 'LEV'], selectedBookIds)).toBe(selectedBookIds);
  });

  // The regression this guards: the project setting is still resolving after a switch, so the book
  // list is not known. Pruning against it would wipe the user's entire book selection rather than
  // narrowing it. "Not known yet" != "no books".
  it('leaves the selection untouched when the available books are not known yet', () => {
    const selectedBookIds = ['GEN', 'EXO'];
    expect(prunePresentBookIds(undefined, selectedBookIds)).toBe(selectedBookIds);
  });

  // The other half of that distinction: Find excludes extra material, so a project holding
  // nothing else has a genuinely empty searchable book list. Treating that as "not known yet" would
  // leave a stale selection live and searchable.
  it('empties the selection when the project has no searchable books at all', () => {
    expect(prunePresentBookIds([], ['GLO', 'FRT'])).toEqual([]);
  });

  it('empties the selection when the project genuinely shares no books with it', () => {
    expect(prunePresentBookIds(['MAT', 'MRK'], ['GEN', 'EXO'])).toEqual([]);
  });

  it('preserves the selection order rather than the available-books order', () => {
    expect(prunePresentBookIds(['GEN', 'EXO', 'LEV'], ['LEV', 'GEN'])).toEqual(['LEV', 'GEN']);
  });

  it('handles an empty selection', () => {
    const selectedBookIds: string[] = [];
    expect(prunePresentBookIds(['GEN'], selectedBookIds)).toBe(selectedBookIds);
  });

  it('is case-sensitive on book ids, which are canonical uppercase', () => {
    expect(prunePresentBookIds(['GEN'], ['gen'])).toEqual([]);
  });
});

describe('callControllerSafely', () => {
  it('invokes the call and reports nothing when the controller is healthy', async () => {
    const call = vi.fn(async () => 'ok');
    const onError = vi.fn();
    callControllerSafely(call, onError);
    await vi.waitFor(() => expect(call).toHaveBeenCalledTimes(1));
    expect(onError).not.toHaveBeenCalled();
  });

  it('swallows a rejected call and reports the reason', async () => {
    const reason = new Error('network gone');
    const onError = vi.fn();
    expect(() => callControllerSafely(() => Promise.reject(reason), onError)).not.toThrow();
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(reason));
  });

  // The regression this guards, reproduced with a REAL revoked proxy — exactly what disposing a
  // network object does to a web-view controller. Reading the method off it throws SYNCHRONOUSLY, so
  // the previous `controller?.method(...).catch(() => {})` shape could not contain it: `.catch` only
  // sees rejections. That uncaught TypeError crashed the Find web view whenever the selected
  // project's editor tab closed and the annotation-cleanup effect fired on the disposed controller.
  it('swallows the SYNCHRONOUS throw from reading a method off a revoked proxy', () => {
    const { proxy, revoke } = Proxy.revocable<{ runAnnotationAction: () => Promise<void> }>(
      { runAnnotationAction: async () => {} },
      {},
    );
    revoke();
    const onError = vi.fn();

    expect(() => callControllerSafely(() => proxy.runAnnotationAction(), onError)).not.toThrow();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(String(onError.mock.calls[0][0])).toContain('revoked');
  });

  it('does not throw on a revoked proxy even with no error handler supplied', () => {
    const { proxy, revoke } = Proxy.revocable<{ runAnnotationAction: () => Promise<void> }>(
      { runAnnotationAction: async () => {} },
      {},
    );
    revoke();

    expect(() => callControllerSafely(() => proxy.runAnnotationAction())).not.toThrow();
  });

  it('tolerates a call that returns undefined rather than a promise', () => {
    const onError = vi.fn();
    expect(() => callControllerSafely(() => undefined, onError)).not.toThrow();
    expect(onError).not.toHaveBeenCalled();
  });
});

describe('resolveScrollGroupForPickedProject', () => {
  const tab = (
    projectId: string,
    scrollGroupId: number,
    webViewId: string,
    webViewType = 'platformScriptureEditor.react',
  ): OpenScrollGroupTab => ({
    projectId,
    scrollGroupId,
    webViewId,
    webViewType,
    projectSource: 'container',
  });

  // The regression this pins: the simple-mode picker reports only a project id, so re-picking the
  // project Find is ALREADY on must not move which of its tabs Find targets. Resolving with an
  // undefined current group skipped straight to "the project's first tab" and silently moved
  // Find from group 1 to group 0.
  it('keeps the tab Find already targets when the same project is picked again', () => {
    const openTabs = [tab('PROJ-A', 0, 'wv-1'), tab('PROJ-A', 1, 'wv-2')];
    expect(resolveForPicked('PROJ-A', 1, openTabs, undefined)).toEqual({
      projectId: 'PROJ-A',
      scrollGroupId: 1,
    });
  });

  // `openTabs` arrives as `[...tabsMap.values()]` — web-view-event arrival order. Two sessions with
  // the same tabs open must resolve identically, so the result cannot depend on that order.
  it('resolves identically no matter what order the open tabs arrive in', () => {
    const tabs = [tab('PROJ-A', 0, 'wv-1'), tab('PROJ-A', 1, 'wv-2'), tab('PROJ-B', 2, 'wv-3')];
    const expected = { projectId: 'PROJ-A', scrollGroupId: 1 };
    expect(resolveForPicked('PROJ-A', 1, tabs, undefined)).toEqual(expected);
    expect(resolveForPicked('PROJ-A', 1, [...tabs].reverse(), undefined)).toEqual(expected);
  });

  // Matches what `projectScrollGroup` mode does for a not-open-project row: the newly picked
  // project lands in the group the user was already reading in.
  it('inherits the current scroll group when the newly picked project has a tab there', () => {
    const openTabs = [tab('PROJ-A', 2, 'wv-1'), tab('PROJ-B', 2, 'wv-2'), tab('PROJ-B', 5, 'wv-3')];
    expect(resolveForPicked('PROJ-B', 2, openTabs, undefined)).toEqual({
      projectId: 'PROJ-B',
      scrollGroupId: 2,
    });
  });

  it('prefers the tab shown in the triggering editor when the current group has none', () => {
    const openTabs = [tab('PROJ-A', 0, 'wv-1'), tab('PROJ-B', 4, 'wv-2'), tab('PROJ-B', 7, 'wv-3')];
    expect(resolveForPicked('PROJ-B', 0, openTabs, 'wv-3')).toEqual({
      projectId: 'PROJ-B',
      scrollGroupId: 7,
    });
  });

  it('falls back to the picked project’s own tab when neither the group nor the editor matches', () => {
    const openTabs = [tab('PROJ-A', 0, 'wv-1'), tab('PROJ-B', 4, 'wv-2')];
    expect(resolveForPicked('PROJ-B', 0, openTabs, 'wv-1')).toEqual({
      projectId: 'PROJ-B',
      scrollGroupId: 4,
    });
  });

  it('matches the picked project case-insensitively', () => {
    const openTabs = [tab('proj-a', 3, 'wv-1')];
    expect(resolveForPicked('PROJ-A', undefined, openTabs, undefined)).toEqual({
      projectId: 'PROJ-A',
      scrollGroupId: 3,
    });
  });

  // The wrapped resolver falls back to ANOTHER open project when the picked one has no tab left.
  // That is right for the reassignment effect but wrong for a click: it would retarget Find at a
  // project the user did not pick. Rejecting it here leaves the reassignment effect to choose.
  it('returns undefined rather than retargeting a project the user did not pick', () => {
    const openTabs = [tab('PROJ-B', 3, 'wv-9')];
    expect(resolveForPicked('PROJ-A', 0, openTabs, undefined)).toBeUndefined();
  });

  it('returns undefined when no tabs are open anywhere', () => {
    expect(resolveForPicked('PROJ-A', 0, [], undefined)).toBeUndefined();
  });
});

describe('resolveTargetEditorWebViewId', () => {
  const EDITOR = 'platformScriptureEditor.react';
  const PANEL = 'platformScriptureEditor.bibleTexts';
  const tab = (
    projectId: string,
    scrollGroupId: number,
    webViewId: string,
    webViewType: string,
  ): OpenScrollGroupTab => ({
    projectId,
    scrollGroupId,
    webViewId,
    webViewType,
    projectSource: 'container',
  });

  it('returns the editor tab matching the selected project and scroll group', () => {
    const tabs = [tab('PROJ-A', 0, 'wv-other', EDITOR), tab('PROJ-A', 1, 'wv-target', EDITOR)];
    expect(resolveTargetEditorWebViewId('PROJ-A', 1, tabs, EDITOR)).toBe('wv-target');
  });

  it('matches the project id case-insensitively', () => {
    expect(
      resolveTargetEditorWebViewId('PROJ-A', 0, [tab('proj-a', 0, 'wv-1', EDITOR)], EDITOR),
    ).toBe('wv-1');
  });

  it('never returns a reference panel, which registers no web view controller', () => {
    // Handing a panel's id to useWebViewController leaves it waiting ~20s for a controller that
    // never arrives, then rejecting unhandled — the trap this resolver exists to avoid.
    expect(
      resolveTargetEditorWebViewId('PROJ-A', 0, [tab('PROJ-A', 0, 'wv-panel', PANEL)], EDITOR),
    ).toBeUndefined();
  });

  it('does not match an editor of the same project in another scroll group', () => {
    expect(
      resolveTargetEditorWebViewId('PROJ-A', 0, [tab('PROJ-A', 1, 'wv-1', EDITOR)], EDITOR),
    ).toBeUndefined();
  });

  it('returns undefined before a project or scroll group is selected', () => {
    const tabs = [tab('PROJ-A', 0, 'wv-1', EDITOR)];
    expect(resolveTargetEditorWebViewId(undefined, 0, tabs, EDITOR)).toBeUndefined();
    expect(resolveTargetEditorWebViewId('PROJ-A', undefined, tabs, EDITOR)).toBeUndefined();
  });
});

describe('resolveTargetTabWebViewId', () => {
  const EDITOR = 'platformScriptureEditor.react';
  const BIBLE_TEXTS = 'platformScriptureEditor.bibleTexts';
  const COMMENTARIES = 'platformScriptureEditor.commentaries';
  const REVEALABLE = new Set([BIBLE_TEXTS, COMMENTARIES]);
  const tab = (
    projectId: string,
    scrollGroupId: number,
    webViewId: string,
    webViewType: string,
  ): OpenScrollGroupTab => ({
    projectId,
    scrollGroupId,
    webViewId,
    webViewType,
    projectSource: 'declared',
  });

  it('returns the panel displaying the selected scripture', () => {
    const tabs = [tab('PROJ-A', 0, 'wv-editor', EDITOR), tab('RES-1', 0, 'wv-panel', BIBLE_TEXTS)];
    expect(resolveTargetTabWebViewId('RES-1', tabs, REVEALABLE)).toBe('wv-panel');
  });

  it('matches the project id case-insensitively', () => {
    expect(
      resolveTargetTabWebViewId('RES-1', [tab('res-1', 0, 'wv-panel', BIBLE_TEXTS)], REVEALABLE),
    ).toBe('wv-panel');
  });

  it('ignores scroll group, unlike the editor resolver', () => {
    // The panel follows the reference through its own group membership; the only action here is
    // activating the tab, so which group it sits in does not decide whether it is the target.
    expect(
      resolveTargetTabWebViewId('RES-1', [tab('RES-1', 3, 'wv-panel', BIBLE_TEXTS)], REVEALABLE),
    ).toBe('wv-panel');
  });

  it('returns undefined for a project open only in an editor', () => {
    expect(
      resolveTargetTabWebViewId('PROJ-A', [tab('PROJ-A', 0, 'wv-editor', EDITOR)], REVEALABLE),
    ).toBeUndefined();
  });

  it('ignores a panel type that is not revealable', () => {
    // The Model text panel is searchable but withheld from reveal — see
    // REVEALABLE_REFERENCE_PANEL_WEB_VIEW_TYPES.
    const tabs = [tab('RES-1', 0, 'wv-model', 'platformScriptureEditor.modelText')];
    expect(resolveTargetTabWebViewId('RES-1', tabs, REVEALABLE)).toBeUndefined();
  });

  it('takes the first match when two panels show the same resource', () => {
    // Documented as arbitrary: every candidate shows the same resource at the same reference, so
    // any of them is a correct destination.
    const tabs = [
      tab('RES-1', 0, 'wv-bible', BIBLE_TEXTS),
      tab('RES-1', 0, 'wv-comm', COMMENTARIES),
    ];
    expect(resolveTargetTabWebViewId('RES-1', tabs, REVEALABLE)).toBe('wv-bible');
  });

  it('returns undefined when no project is selected', () => {
    expect(
      resolveTargetTabWebViewId(undefined, [tab('RES-1', 0, 'wv-panel', BIBLE_TEXTS)], REVEALABLE),
    ).toBeUndefined();
  });
});

describe('buildSearchRegex – block-boundary whitespace groups', () => {
  const categorizer: CharacterCategorizer = {
    baseCharacterClassRegex: '\\p{L}',
    diacriticCharacterClassRegex: '\\p{Mn}',
    wordMedialCharacterRegex: '',
    wordBreakRegex: '\\s+',
    allowInvisibleCharacters: false,
  };
  const baseOptions: FindOptions = {
    scope: [{ bookId: 'MAT' }],
    searchString: '',
    caseInsensitive: true,
    useRegex: false,
    verseTextOnly: false,
    wordRestriction: 'none',
    ignoreWhitespaceDifferences: false,
    ignoreDiacritics: false,
  };

  it('names each interior whitespace run uniquely so a multi-run query compiles', () => {
    const regex = buildSearchRegex(
      { ...baseOptions, searchString: 'of Abraham. Abraham became' },
      categorizer,
    );
    expect(regex.source).toContain(`(?<${SEARCH_WHITESPACE_GROUP_PREFIX}0>`);
    expect(regex.source).toContain(`(?<${SEARCH_WHITESPACE_GROUP_PREFIX}1>`);
    expect(regex.source).toContain(`(?<${SEARCH_WHITESPACE_GROUP_PREFIX}2>`);
    // The group name is also asserted literally, alongside every SEARCH_WHITESPACE_GROUP_PREFIX
    // interpolation in this suite: an interpolated-only assertion can pass on a falsy imported
    // constant.
    expect(regex.source).toContain('(?<ws0>');
    expect(regex.source).toContain('(?<ws1>');
    expect(regex.source).toContain('(?<ws2>');
    expect(regex.flags).toContain('d');
  });

  it('lets an interior run match zero characters', () => {
    const regex = buildSearchRegex({ ...baseOptions, searchString: 'a b' }, categorizer);
    expect(regex.test('ab')).toBe(true);
    regex.lastIndex = 0;
    expect(regex.test('a b')).toBe(true);
  });

  it('keeps a whitespace-only query matching whitespace', () => {
    const regex = buildSearchRegex({ ...baseOptions, searchString: ' ' }, categorizer);
    expect(regex.source).not.toContain(`(?<${SEARCH_WHITESPACE_GROUP_PREFIX}`);
    expect(regex.source).not.toContain('(?<ws');
    expect('a b'.match(regex)?.length).toBe(1);
  });

  it('collapses an interior run when ignoring whitespace differences', () => {
    const regex = buildSearchRegex(
      { ...baseOptions, searchString: 'a b', ignoreWhitespaceDifferences: true },
      categorizer,
    );
    expect(regex.test('a   b')).toBe(true);
    regex.lastIndex = 0;
    expect(regex.test('ab')).toBe(true);
  });

  it('treats ~ as whitespace inside the group when invisible characters are not allowed', () => {
    const regex = buildSearchRegex(
      { ...baseOptions, searchString: 'a b', ignoreWhitespaceDifferences: true },
      categorizer,
    );
    expect(regex.test('a~b')).toBe(true);
  });

  it('emits no groups and no d flag in regex mode', () => {
    const regex = buildSearchRegex(
      { ...baseOptions, searchString: 'a\\s+b', useRegex: true },
      categorizer,
    );
    expect(regex.source).not.toContain(`(?<${SEARCH_WHITESPACE_GROUP_PREFIX}`);
    expect(regex.source).not.toContain('(?<ws');
    expect(regex.flags).not.toContain('d');
  });

  it('tolerates a diacritic inside an interior whitespace run when whitespace is collapsed', () => {
    // Collapsing whitespace must not match less than matching it exactly does: the diacritic class
    // sits inside the run's repetition, so a combining mark between two spaces is tolerated under
    // both settings of ignoreWhitespaceDifferences (see the sibling test below for the other one).
    const regex = buildSearchRegex(
      {
        ...baseOptions,
        searchString: 'a \u0301 b',
        ignoreDiacritics: true,
        ignoreWhitespaceDifferences: true,
      },
      categorizer,
    );
    regex.lastIndex = 0;
    expect(regex.test('a   b')).toBe(true);
    regex.lastIndex = 0;
    expect(regex.test('a \u0301 b')).toBe(true);
  });

  it('tolerates a diacritic between two whitespace code points when whitespace is matched exactly', () => {
    // With ignoreWhitespaceDifferences off, an interior run compiles as a literal sequence of its
    // code points. The diacritic class has to follow *each* of them: one class after the whole run
    // would require the two spaces to be adjacent, so text carrying a combining mark between them
    // would stop matching.
    const regex = buildSearchRegex(
      {
        ...baseOptions,
        searchString: 'a  b',
        ignoreDiacritics: true,
        ignoreWhitespaceDifferences: false,
      },
      categorizer,
    );
    regex.lastIndex = 0;
    expect(regex.test('a  b')).toBe(true);
    regex.lastIndex = 0;
    expect(regex.test('a \u0301 b')).toBe(true);
  });
});

describe('buildReplacedAllMessage', () => {
  // The real English templates, so the assertions below read as the sentences a user sees and a
  // wording change that reintroduces a concatenation seam shows up here.
  const STRINGS = {
    '%webView_find_replacedOneOccurrence%': 'Replaced 1 occurrence',
    '%webView_find_replacedNOccurrences%': 'Replaced {count} occurrences',
    '%webView_find_replacedOneOccurrenceSkippedOneResult%':
      'Replaced 1 occurrence. Skipped 1 result that would delete a marker.',
    '%webView_find_replacedOneOccurrenceSkippedNResults%':
      'Replaced 1 occurrence. Skipped {skippedCount} results that would delete a marker.',
    '%webView_find_replacedNOccurrencesSkippedOneResult%':
      'Replaced {replacedCount} occurrences. Skipped 1 result that would delete a marker.',
    '%webView_find_replacedNOccurrencesSkippedNResults%':
      'Replaced {replacedCount} occurrences. Skipped {skippedCount} results that would delete a marker.',
  };

  it('reports the plain replaced count when nothing was skipped', () => {
    expect(buildReplacedAllMessage(STRINGS, 1, 0)).toBe('Replaced 1 occurrence');
    expect(buildReplacedAllMessage(STRINGS, 3, 0)).toBe('Replaced 3 occurrences');
  });

  it('uses the singular skipped form for one skipped result', () => {
    // One skipped result is the ordinary case, and a shared plural template renders it as
    // "Skipped 1 results".
    expect(buildReplacedAllMessage(STRINGS, 3, 1)).toBe(
      'Replaced 3 occurrences. Skipped 1 result that would delete a marker.',
    );
    expect(buildReplacedAllMessage(STRINGS, 1, 1)).toBe(
      'Replaced 1 occurrence. Skipped 1 result that would delete a marker.',
    );
  });

  it('inflects both counts independently', () => {
    expect(buildReplacedAllMessage(STRINGS, 1, 2)).toBe(
      'Replaced 1 occurrence. Skipped 2 results that would delete a marker.',
    );
    expect(buildReplacedAllMessage(STRINGS, 3, 2)).toBe(
      'Replaced 3 occurrences. Skipped 2 results that would delete a marker.',
    );
  });

  it('leaves no placeholder unresolved and no clause seam in any outcome', () => {
    [0, 1, 2].forEach((skippedCount) =>
      [1, 2].forEach((replacedCount) => {
        const message = buildReplacedAllMessage(STRINGS, replacedCount, skippedCount);
        expect(message).not.toMatch(/[{}]/);
        // A sentence joined in code shows up as ". " with no preceding period, or as two
        // sentences run together — the template owns the punctuation instead.
        expect(message).not.toMatch(/\woccurrences? Skipped/);
      }),
    );
  });
});

describe('selectWrittenBookSnapshots', () => {
  const SNAPSHOTS = new Map([
    ['GEN', 'gen usfm'],
    ['EXO', 'exo usfm'],
    ['LEV', 'lev usfm'],
  ]);
  const BOOK_ORDER = ['GEN', 'EXO', 'LEV'];

  function outcomes(
    ...statuses: ('fulfilled' | 'rejected')[]
  ): PromiseSettledResult<ReplaceOutcome | undefined>[] {
    return statuses.map((status) =>
      status === 'fulfilled'
        ? { status, value: undefined }
        : { status, reason: new Error('refused') },
    );
  }

  it('drops the book whose replace was refused, since it never wrote', () => {
    // Restoring a refused book's snapshot would overwrite whatever changed in it since the
    // snapshot was taken — and a cache-invalidation rejection means something did.
    const { writtenBookSnapshots } = selectWrittenBookSnapshots(
      SNAPSHOTS,
      BOOK_ORDER,
      outcomes('fulfilled', 'rejected', 'fulfilled'),
    );

    expect([...writtenBookSnapshots.keys()]).toEqual(['GEN', 'LEV']);
  });

  it('returns nothing to roll back when the first book is the one that failed', () => {
    const selection = selectWrittenBookSnapshots(
      SNAPSHOTS,
      BOOK_ORDER,
      outcomes('rejected', 'rejected', 'rejected'),
    );

    expect(selection.writtenBookSnapshots.size).toBe(0);
    expect(selection.writtenBookIdsWithoutSnapshot).toEqual([]);
  });

  it('keeps every book when all of them wrote', () => {
    expect([
      ...selectWrittenBookSnapshots(
        SNAPSHOTS,
        BOOK_ORDER,
        outcomes('fulfilled', 'fulfilled', 'fulfilled'),
      ).writtenBookSnapshots.keys(),
    ]).toEqual(BOOK_ORDER);
  });

  it('pairs each snapshot with its own outcome rather than by position in the snapshot map', () => {
    // The snapshots are gathered per unique book id and the replace calls are issued per book
    // group; nothing guarantees the two iterate in the same order, so the book id is what has to
    // carry the pairing.
    const { writtenBookSnapshots } = selectWrittenBookSnapshots(
      SNAPSHOTS,
      ['LEV', 'GEN', 'EXO'],
      outcomes('rejected', 'fulfilled', 'fulfilled'),
    );

    expect([...writtenBookSnapshots.keys()]).toEqual(['GEN', 'EXO']);
  });

  it('drops a book that has no outcome at all rather than restoring it blindly', () => {
    expect([
      ...selectWrittenBookSnapshots(
        SNAPSHOTS,
        ['GEN'],
        outcomes('fulfilled'),
      ).writtenBookSnapshots.keys(),
    ]).toEqual(['GEN']);
  });

  it('reports a book that wrote but has no snapshot, since nothing can roll it back', () => {
    // A book whose snapshot could not be read still holds its replacements after a partial
    // failure. Dropping it silently would tell the user the project was left unchanged.
    const selection = selectWrittenBookSnapshots(
      new Map([['GEN', 'gen usfm']]),
      BOOK_ORDER,
      outcomes('fulfilled', 'fulfilled', 'rejected'),
    );

    expect([...selection.writtenBookSnapshots.keys()]).toEqual(['GEN']);
    expect(selection.writtenBookIdsWithoutSnapshot).toEqual(['EXO']);
  });

  describe('given how many ranges each call sent', () => {
    /** GEN sent two ranges, EXO one, LEV three */
    const RANGE_COUNTS = [2, 1, 3];

    it('drops a fulfilled book whose every range was skipped as changed, since it wrote nothing', () => {
      const selection = selectWrittenBookSnapshots(
        SNAPSHOTS,
        BOOK_ORDER,
        [
          { status: 'fulfilled', value: { changedIndexes: [] } },
          { status: 'fulfilled', value: { changedIndexes: [0] } },
          { status: 'fulfilled', value: { changedIndexes: [0, 1, 2] } },
        ],
        RANGE_COUNTS,
      );

      expect([...selection.writtenBookSnapshots.keys()]).toEqual(['GEN']);
      expect(selection.writtenBookIdsWithoutSnapshot).toEqual([]);
    });

    it('keeps a fulfilled book that wrote some of its ranges', () => {
      const { writtenBookSnapshots } = selectWrittenBookSnapshots(
        SNAPSHOTS,
        BOOK_ORDER,
        [
          { status: 'fulfilled', value: { changedIndexes: [1] } },
          { status: 'fulfilled', value: { changedIndexes: [0] } },
          { status: 'fulfilled', value: { changedIndexes: [0, 2] } },
        ],
        RANGE_COUNTS,
      );

      expect([...writtenBookSnapshots.keys()]).toEqual(['GEN', 'LEV']);
    });

    it('still drops a rejected book', () => {
      const { writtenBookSnapshots } = selectWrittenBookSnapshots(
        SNAPSHOTS,
        BOOK_ORDER,
        [
          { status: 'fulfilled', value: { changedIndexes: [] } },
          { status: 'rejected', reason: new Error('refused') },
          { status: 'fulfilled', value: { changedIndexes: [] } },
        ],
        RANGE_COUNTS,
      );

      expect([...writtenBookSnapshots.keys()]).toEqual(['GEN', 'LEV']);
    });
  });
});

describe('shouldSearchAgainAfterReplaceAll', () => {
  it('keeps the list after a successful revert when no result was skipped as changed', () => {
    expect(
      shouldSearchAgainAfterReplaceAll({
        isCancelled: true,
        isRevertSuccessful: true,
        changedCount: 0,
      }),
    ).toBe(false);
  });

  it('searches again after a successful revert when some results were skipped as changed', () => {
    expect(
      shouldSearchAgainAfterReplaceAll({
        isCancelled: true,
        isRevertSuccessful: true,
        changedCount: 2,
      }),
    ).toBe(true);
  });

  it('searches again when the revert failed', () => {
    expect(
      shouldSearchAgainAfterReplaceAll({
        isCancelled: true,
        isRevertSuccessful: false,
        changedCount: 0,
      }),
    ).toBe(true);
  });

  it('searches again when the replacement was kept', () => {
    expect(
      shouldSearchAgainAfterReplaceAll({
        isCancelled: false,
        isRevertSuccessful: false,
        changedCount: 0,
      }),
    ).toBe(true);
  });
});

describe('getChangedResults', () => {
  const a = { name: 'a' };
  const b = { name: 'b' };
  const c = { name: 'c' };
  const groups = [{ results: [a, b] }, { results: [c] }];

  it("maps each group's changed indexes onto that group's results", () => {
    expect(getChangedResults(groups, [{ changedIndexes: [1] }, { changedIndexes: [] }])).toEqual(
      new Set([b]),
    );
  });

  it('collects every skipped result across groups', () => {
    expect(
      getChangedResults(groups, [{ changedIndexes: [0, 1] }, { changedIndexes: [0] }]),
    ).toEqual(new Set([a, b, c]));
  });

  it('is empty when nothing was skipped', () => {
    expect(getChangedResults(groups, [{ changedIndexes: [] }, { changedIndexes: [] }]).size).toBe(
      0,
    );
  });
});

describe('buildReplacedAllMessage with results that changed after the search', () => {
  const STRINGS = {
    '%webView_find_replacedOneOccurrence%': 'Replaced 1 occurrence',
    '%webView_find_replacedNOccurrences%': 'Replaced {count} occurrences',
    '%webView_find_replacedOneOccurrenceSkippedOneResult%':
      'Replaced 1 occurrence. Skipped 1 result that would delete a marker.',
    '%webView_find_replacedNOccurrencesSkippedOneResult%':
      'Replaced {replacedCount} occurrences. Skipped 1 result that would delete a marker.',
    '%webView_find_replace_textChangedAllResults%':
      'Nothing was replaced. The text changed after the search.',
    '%webView_find_replace_textChangedOrMarkerAllResults%':
      'Nothing was replaced. Each result either changed after the search or would delete a marker.',
    '%webView_find_replacedNOfMResultsTextChanged%':
      'Replaced {replacedCount} of {totalCount} results. The rest changed after the search and were skipped.',
    '%webView_find_replacedNOfMResultsTextChangedOrMarker%':
      'Replaced {replacedCount} of {totalCount} results. The rest changed after the search or would delete a marker, and were skipped.',
  };

  it('reports replaced of total when some results changed', () => {
    expect(buildReplacedAllMessage(STRINGS, 2, 0, 1)).toBe(
      'Replaced 2 of 3 results. The rest changed after the search and were skipped.',
    );
  });

  it('reports replaced of total when results changed or would delete a marker', () => {
    expect(buildReplacedAllMessage(STRINGS, 1, 1, 1)).toBe(
      'Replaced 1 of 3 results. The rest changed after the search or would delete a marker, and were skipped.',
    );
  });

  it('reports that nothing was replaced when every result changed', () => {
    expect(buildReplacedAllMessage(STRINGS, 0, 0, 2)).toBe(
      STRINGS['%webView_find_replace_textChangedAllResults%'],
    );
  });

  it('reports that nothing was replaced when the rest would delete a marker', () => {
    expect(buildReplacedAllMessage(STRINGS, 0, 1, 1)).toBe(
      STRINGS['%webView_find_replace_textChangedOrMarkerAllResults%'],
    );
  });

  it('reports replaced and marker-skipped counts when no result changed', () => {
    expect(buildReplacedAllMessage(STRINGS, 2, 1)).toBe(
      'Replaced 2 occurrences. Skipped 1 result that would delete a marker.',
    );
  });
});

describe('resolveGoToResultTarget', () => {
  const noTargets = {
    targetEditorWebViewId: undefined,
    hasEditorController: false,
    targetReferencePanelWebViewId: undefined,
    isShownInReferencePanel: false,
    targetTextCollectionWebViewId: undefined,
    projectId: 'project-1',
  };

  it('drives the editor when one shows the scripture and its controller is ready', () => {
    expect(
      resolveGoToResultTarget({
        ...noTargets,
        targetEditorWebViewId: 'editor',
        hasEditorController: true,
        targetReferencePanelWebViewId: 'bible-texts',
        isShownInReferencePanel: true,
        targetTextCollectionWebViewId: 'grid',
      }),
    ).toEqual({ kind: 'editor', webViewId: 'editor' });
  });

  it('targets nothing while the editor has no controller yet, not a panel showing it too', () => {
    expect(
      resolveGoToResultTarget({
        ...noTargets,
        targetEditorWebViewId: 'editor',
        targetReferencePanelWebViewId: 'bible-texts',
        isShownInReferencePanel: true,
        targetTextCollectionWebViewId: 'grid',
      }),
    ).toEqual({ kind: 'none' });
  });

  it('activates a revealable reference panel over the Text Collection', () => {
    expect(
      resolveGoToResultTarget({
        ...noTargets,
        targetReferencePanelWebViewId: 'bible-texts',
        isShownInReferencePanel: true,
        targetTextCollectionWebViewId: 'grid',
      }),
    ).toEqual({ kind: 'referencePanel', webViewId: 'bible-texts' });
  });

  it('targets nothing when only Model text shows the scripture, which is already on screen', () => {
    expect(
      resolveGoToResultTarget({
        ...noTargets,
        isShownInReferencePanel: true,
        targetTextCollectionWebViewId: 'grid',
      }),
    ).toEqual({ kind: 'none' });
  });

  it('reveals the scripture in the Text Collection when nothing else shows it', () => {
    expect(
      resolveGoToResultTarget({ ...noTargets, targetTextCollectionWebViewId: 'grid' }),
    ).toEqual({ kind: 'textCollection', webViewId: 'grid', projectId: 'project-1' });
  });

  it('targets nothing in the Text Collection without a project to reveal', () => {
    expect(
      resolveGoToResultTarget({
        ...noTargets,
        targetTextCollectionWebViewId: 'grid',
        projectId: undefined,
      }),
    ).toEqual({ kind: 'none' });
  });

  it('targets nothing when no tab shows the scripture', () => {
    expect(resolveGoToResultTarget(noTargets)).toEqual({ kind: 'none' });
  });
});
