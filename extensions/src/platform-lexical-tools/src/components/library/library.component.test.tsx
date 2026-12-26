// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type {
  EncyclopediaArticle,
  EncyclopediaArticleKey,
  EncyclopediaArticleSummary,
  EncyclopediaGroups,
  EncyclopediaHandbook,
  ImageDetails,
  ImageGroups,
  LibraryDomainKey,
  LibraryDomainMeaningsSelector,
  LibraryEntry,
  LibraryEntryKey,
  LibraryMeaning,
  LibraryWordRequest,
  TextualNote,
  TextualNoteGroups,
  TextualNoteGuide,
  TextualNoteSummary,
} from 'platform-lexical-tools';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Library, LibraryProps } from './library.component';

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    vi.fn(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
  );
  vi.stubGlobal(
    'IntersectionObserver',
    vi.fn(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
  );
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.scrollTo = vi.fn();
});

const STRINGS = {
  '%platformLexicalTools_library_tab_textualNotes%': 'Textual notes',
  '%platformLexicalTools_library_textualNotes_oldTestamentOnly%':
    'The Textual notes cover the Old Testament only.',
  '%platformLexicalTools_library_textualNotes_rating%': 'Rating',
  '%platformLexicalTools_library_textualNotes_factors%': 'Factors',
  '%platformLexicalTools_library_textualNotes_aboutFactors%': 'About the factors',
  '%platformLexicalTools_library_tab_encyclopedia%': 'Encyclopedia',
  '%platformLexicalTools_library_tab_notYetAvailable%': 'Not available yet',
  '%platformLexicalTools_library_encyclopedia_passage%': 'This passage',
  '%platformLexicalTools_library_encyclopedia_contents%': 'Contents',
  '%platformLexicalTools_library_encyclopedia_details%': 'Details',
  '%platformLexicalTools_library_encyclopedia_articleNotFound%': 'This article could not be found.',
  '%platformLexicalTools_library_encyclopedia_thisWord%': 'This word',
  '%platformLexicalTools_library_encyclopedia_thisVerse%': 'This verse',
  '%platformLexicalTools_library_encyclopedia_thisChapter%': 'This chapter',
  '%platformLexicalTools_library_encyclopedia_thisBook%': 'This book',
  '%platformLexicalTools_library_encyclopedia_showAll%': 'Show all {count}',
  '%platformLexicalTools_library_encyclopedia_nothingLinked%':
    'No articles are linked to {reference}, its chapter or its book.',
  '%platformLexicalTools_library_encyclopedia_showTopics%': 'Show the topics under {title}',
  '%platformLexicalTools_library_encyclopedia_hideTopics%': 'Hide the topics under {title}',
  '%platformLexicalTools_library_back%': 'Back',
  '%platformLexicalTools_library_forward%': 'Forward',
  '%platformLexicalTools_library_thisVerse%': 'This verse',
  '%platformLexicalTools_library_allEntries%': 'All entries',
  '%platformLexicalTools_library_usedHere%': 'Used here',
  '%platformLexicalTools_library_inDomain%': 'In {domain}',
  '%platformLexicalTools_library_noSeparateEntry%': '{lemma} has no separate entry',
  '%platformLexicalTools_library_noPackage%': 'The dictionary is not installed.',
  '%platformLexicalTools_library_occurrences%': '{count} occurrences',
  '%platformLexicalTools_library_occurrences_one%': '{count} occurrence',
  '%platformLexicalTools_library_showAllContextualMeanings_one%': 'Show {count} meaning in context',
  '%platformLexicalTools_library_domainMeaningCount_one%': '{count} meaning',
  '%platformLexicalTools_library_showSubdomains%': 'Show the domains under {domain}',
  '%platformLexicalTools_library_hideSubdomains%': 'Hide the domains under {domain}',
  '%platformLexicalTools_library_filterPlaceholder%': 'Find a lemma',
  '%platformLexicalTools_library_clearDomainFilter%':
    'Show all entries, not only those in {domain}',
  '%platformLexicalTools_library_showAllContextualMeanings%':
    'Show all {count} meanings in context',
  '%platformLexicalTools_library_showContextualMeaningsInVerse%': 'Show only those in {reference}',
  '%platformLexicalTools_library_domains%': 'Domains',
  '%platformLexicalTools_library_lexicalDomains%': 'Lexical domains',
  '%platformLexicalTools_library_contextualDomains%': 'Contextual domains',
  '%platformLexicalTools_library_domainKind_lexical%': 'Lexical domain',
  '%platformLexicalTools_library_domainKind_contextual%': 'Contextual domain',
  '%platformLexicalTools_library_domainLinkTooltip%': '{kind}: show the entries in it',
  '%platformLexicalTools_library_filterDomainsPlaceholder%': 'Find a domain',
  '%platformLexicalTools_library_domainMeaningCount%': '{count} meanings',
  '%platformLexicalTools_library_noMatchingDomains%': 'No domains match',
  '%platformLexicalTools_library_collocations%': 'Collocations',
  '%platformLexicalTools_library_synonyms%': 'Synonyms',
  '%platformLexicalTools_library_relatedNames%': 'Related names',
  '%platformLexicalTools_library_showLemmas%': 'Show all {count}',
  '%platformLexicalTools_library_hideLemmas%': 'Hide',
  '%platformLexicalTools_library_tab_images%': 'Images',
  '%platformLexicalTools_library_tab_maps%': 'Maps',
  '%platformLexicalTools_library_images_nothingLinked%':
    'No images are linked to {reference}, its chapter or its book.',
  '%platformLexicalTools_library_maps_nothingLinked%':
    'No maps are linked to {reference}, its chapter or its book.',
  '%platformLexicalTools_library_images_imageNotFound%': 'This image could not be found.',
  '%platformLexicalTools_library_encyclopedia_imageUnavailable%':
    'This image is not available yet.',
  '%platformLexicalTools_library_images_keywords%': 'Keywords',
  '%platformLexicalTools_library_images_references%': 'Bible references',
};

const NO_NOTES: TextualNoteGroups = { word: [], verse: [], chapter: [], book: [] };

function noteSummary(noteId: string, extra: Partial<TextualNoteSummary> = {}): TextualNoteSummary {
  return {
    noteId,
    book: 'GEN',
    chapter: 2,
    verse: 24,
    lastChapter: 2,
    lastVerse: 24,
    rating: 'B',
    preferredSource: '<heb>וְדָבַק</heb>',
    suggestion: `Suggestion ${noteId}`,
    language: 'en',
    ...extra,
  };
}

const NOTE_GUIDE: TextualNoteGuide = {
  language: 'en',
  ratings: [{ kind: 'item', key: 'B', text: 'B: some doubt' }],
  factors: [
    { kind: 'heading3', key: '4', text: 'Simplification = Factor 4.' },
    { kind: 'paragraph', text: 'The easier reading came later.' },
  ],
};

function fakeNote(noteId: string): TextualNote {
  return {
    ...noteSummary(noteId),
    remark: 'A remark',
    marbleWordIds: ['00100202400010'],
    readings: [
      {
        source: '<heb>וְדָבַק</heb>',
        rating: 'B',
        factors: ['4', '7(?)'],
        literal: 'and he will cling',
        versions: [{ version: 'RSV', rendering: 'cleaves' }],
      },
      { source: '<heb>וְדָבְקוּ</heb>', factors: [], versions: [] },
    ],
  };
}

function meaning(id: string, gloss: string, extra: Partial<LibraryMeaning> = {}): LibraryMeaning {
  return {
    id,
    kind: 'LEX',
    indent: 0,
    glosses: [gloss],
    forms: [],
    valency: [],
    collocations: [],
    synonyms: [],
    antonyms: [],
    domains: [],
    coreDomains: [],
    occurrenceCount: 1,
    occurrences: [{ book: 'GEN', chapter: 2, verse: 24 }],
    isFallback: false,
    contextualMeanings: [],
    ...extra,
  };
}

const FATHER: LibraryEntry = {
  lexicon: 'SDBH',
  entryId: '000001000000000',
  lemma: 'אָב',
  strongs: [],
  alternativeLemmas: [],
  authors: [],
  notes: [],
  forms: [
    {
      partsOfSpeech: ['noun m'],
      relatedLemmas: [],
      relatedNames: [],
      meanings: [
        meaning('000001001001000', 'father', {
          letter: 'a',
          domains: [
            { code: '002', label: 'Events' },
            { code: '002001', label: 'Family' },
          ],
          coreDomains: [{ code: '097', label: 'Kinship' }],
          contextualMeanings: [
            meaning('000001001001001', 'human father', {
              kind: 'CON',
              domains: [{ code: '084', label: 'Human' }],
            }),
            meaning('000001001001002', 'honoured father', {
              kind: 'CON',
              occurrences: [{ book: 'EXO', chapter: 20, verse: 12 }],
            }),
          ],
        }),
        meaning('000001001002000', 'ancestor', { letter: 'b' }),
      ],
    },
  ],
};

const HOUSE: LibraryEntry = {
  ...FATHER,
  entryId: '000002000000000',
  lemma: 'בַּיִת',
  forms: [
    {
      partsOfSpeech: ['noun m'],
      relatedLemmas: [],
      relatedNames: [],
      meanings: [
        meaning('000002001001000', 'house', {
          letter: 'a',
          occurrenceCount: 5,
          occurrences: [
            { book: 'GEN', chapter: 32, verse: 26 },
            { book: 'GEN', chapter: 32, verse: 32 },
            { book: 'GEN', chapter: 32, verse: 33 },
            { book: 'EXO', chapter: 28, verse: 42 },
            { book: 'EXO', chapter: 32, verse: 27 },
          ],
        }),
      ],
    },
  ],
};

const ENTRIES = new Map([FATHER, HOUSE].map((entry) => [entry.entryId, entry]));

const LEXICAL_EVENTS: LibraryDomainKey = {
  lexicon: 'SDBH',
  kind: 'lexical',
  code: '002',
  label: 'Events',
};
const LEXICAL_FAMILY: LibraryDomainKey = { ...LEXICAL_EVENTS, code: '002001', label: 'Family' };
const CONTEXTUAL_KINSHIP: LibraryDomainKey = {
  lexicon: 'SDBH',
  kind: 'contextual',
  code: '097',
  label: 'Kinship',
};

const CONTEXTUAL_HUMAN: LibraryDomainKey = {
  lexicon: 'SDBH',
  kind: 'contextual',
  code: '084',
  label: 'Human',
};

function request(requestNumber: number, lemma: string, marbleWordId?: string): LibraryWordRequest {
  return {
    requestNumber,
    occurrence: {
      lemma,
      marbleWordId,
      sourceLanguage: 'hbo',
      book: 'GEN',
      chapter: 2,
      verse: '24',
    },
  };
}

const NO_ARTICLES: EncyclopediaGroups = { word: [], verse: [], chapter: [], book: [] };

const NO_IMAGES: ImageGroups = { word: [], verse: [], chapter: [], book: [] };

const IMAGE_SET = { isAvailable: true, imageCount: 3, mapCount: 1 };

function imageSummary(marbleImageId: string, title: string) {
  return {
    marbleImageId,
    title,
    thumbnailUrl: `papi-extension://x/thumbnails/${marbleImageId}.webp`,
    linkCount: 1,
  };
}

function fakeImageDetails(marbleImageId: string): ImageDetails {
  return {
    marbleImageId,
    type: 'IMG',
    collection: 'WEB',
    url: `papi-extension://x/${marbleImageId}.webp`,
    width: 1200,
    height: 800,
    copyright: 'CC0, Pixabay',
    language: 'en',
    title: `Image ${marbleImageId}`,
    description: 'A rock dove',
    subject: 'ANIMALS',
    tags: 'περιστερά',
    references: [
      { first: '00100800800010', last: '00100800800010' },
      { first: '00100800800012', last: '00100800800012' },
      { first: '00100801000002', last: '00100801100020' },
    ],
  };
}

/** An article titled after its key, with a verse link (Genesis 3:1) and a link to Realia 4 */
function fakeArticle({ handbook, articleKey }: EncyclopediaArticleKey): EncyclopediaArticle {
  return {
    handbook,
    articleKey,
    title: `Article ${handbook} ${articleKey}`,
    handbookTitle: handbook,
    attribution: '',
    path: [],
    children: [],
    sections: [
      {
        kind: 'discussion',
        heading: '',
        subheading: '',
        paragraphs: ['See <s>00100300100002</s> and <l target="REALIA:4">the altar</l>.'],
        lemmas: [],
      },
    ],
    images: {},
  };
}

const HANDBOOKS: EncyclopediaHandbook[] = [
  { handbook: 'FAUNA', title: 'Animals in the Bible', shortTitle: 'Fauna', attribution: '© UBS' },
  { handbook: 'REALIA', title: 'Human-made Things', shortTitle: 'Realia', attribution: '© UBS' },
];

function articleSummary(
  handbook: string,
  articleKey: string,
  title: string,
  extra: Partial<EncyclopediaArticleSummary> = {},
): EncyclopediaArticleSummary {
  return { handbook, articleKey, title, path: [], lemmas: [], linkCount: 1, ...extra };
}

function renderLibrary(props: Partial<LibraryProps> = {}) {
  const scrRef = props.scrRef ?? { book: 'GEN', chapterNum: 2, verseNum: 24 };
  const allProps: LibraryProps = {
    localizedStrings: STRINGS,
    scrRef,
    // Most tests use a verse numbered alike in every versification
    sourceTextScrRef: scrRef,
    packageInfo: { isAvailable: true, language: 'en', lexicons: ['SDBH', 'SDBG'] },
    wordRequest: undefined,
    isReady: true,
    getEntry: vi.fn(async (key: LibraryEntryKey) => ENTRIES.get(key.entryId)),
    getEntryByLemma: vi.fn(async () => undefined),
    getEntryList: vi.fn(async () => ({ total: 0, entries: [] })),
    getVerseEntries: vi.fn(async () => [
      { lexicon: 'SDBH' as const, entryId: HOUSE.entryId, lemma: HOUSE.lemma, glosses: ['house'] },
    ]),
    getWordTarget: vi.fn(async ({ marbleWordId }) => {
      if (marbleWordId === '00100202400010')
        return {
          lexicon: 'SDBH' as const,
          entryId: FATHER.entryId,
          lexicalMeaningId: '000001001001000',
          contextualMeaningId: '000001001001001',
        };
      if (marbleWordId === '00100202400099')
        return {
          lexicon: 'SDBH' as const,
          entryId: FATHER.entryId,
          lexicalMeaningId: '000001001001000',
        };
      return undefined;
    }),
    getDomains: vi.fn(async () => [
      { ...LEXICAL_EVENTS, meaningCount: 2, depth: 0 },
      { ...LEXICAL_FAMILY, meaningCount: 2, depth: 1 },
      { ...CONTEXTUAL_KINSHIP, meaningCount: 1, depth: 0 },
      { ...CONTEXTUAL_HUMAN, meaningCount: 1, depth: 0 },
    ]),
    getDomainMeanings: vi.fn(async (selector: LibraryDomainMeaningsSelector) => ({
      total: 2,
      meanings: [
        {
          lexicon: 'SDBH' as const,
          entryId: FATHER.entryId,
          lemma: FATHER.lemma,
          lexicalMeaningId: '000001001001000',
          letter: 'a',
          glosses: ['father'],
        },
        {
          lexicon: 'SDBH' as const,
          entryId: HOUSE.entryId,
          lemma: HOUSE.lemma,
          lexicalMeaningId: '000002001001000',
          letter: 'a',
          glosses: ['house'],
        },
      ],
      path: selector.code === LEXICAL_FAMILY.code ? [LEXICAL_EVENTS, LEXICAL_FAMILY] : [selector],
    })),
    encyclopediaInfo: { isAvailable: false, handbooks: [] },
    getEncyclopediaGroups: vi.fn(async () => NO_ARTICLES),
    getEncyclopediaContents: vi.fn(async () => []),
    getEncyclopediaArticle: vi.fn(async (key: EncyclopediaArticleKey) => fakeArticle(key)),
    imageSetInfo: { isAvailable: false, imageCount: 0, mapCount: 0 },
    getImageGroups: vi.fn(async () => NO_IMAGES),
    getImageDetails: vi.fn(async (marbleImageId: string) => fakeImageDetails(marbleImageId)),
    textualNotesInfo: { isAvailable: false, noteCount: 0 },
    getTextualNoteGroups: vi.fn(async () => NO_NOTES),
    getTextualNote: vi.fn(async (noteId: string) => fakeNote(noteId)),
    getTextualNoteGuide: vi.fn(async () => NOTE_GUIDE),
    onPickNote: vi.fn(),
    languages: ['en'],
    onSelectOccurrence: vi.fn(),
    ...props,
  };
  return { ...render(<Library {...allProps} />), props: allProps };
}

describe('Library', () => {
  it('opens a handed-over word at its entry, outlining the meaning used', async () => {
    renderLibrary({ wordRequest: request(1, 'אָב', '00100202400010') });

    expect(await screen.findByRole('heading', { name: 'אָב' })).toBeInTheDocument();
    const usedHere = document.querySelectorAll('[data-used-here]');
    expect([...usedHere].map((element) => element.getAttribute('data-meaning-id'))).toEqual([
      '000001001001000',
      '000001001001001',
    ]);
    // The contextual meaning used here is shown; the one that does not occur in the verse is not
    expect(screen.getByText('human father')).toBeInTheDocument();
    expect(screen.queryByText('honoured father')).not.toBeInTheDocument();
    // The other lexical meaning is not outlined
    const ancestorCard = screen.getByText('ancestor').closest('[data-meaning-id]');
    expect(ancestorCard).not.toHaveAttribute('data-used-here');
  });

  it('shows alternate forms beside the lemma, and keeps the commas between Hebrew words outside them', async () => {
    const [houseMeaning, ...otherMeanings] = HOUSE.forms[0].meanings;
    const house: LibraryEntry = {
      ...HOUSE,
      alternativeLemmas: ['בָּתִּים', 'בֵּית'],
      forms: [
        {
          ...HOUSE.forms[0],
          relatedLemmas: ['בנה', 'בן'],
          meanings: [{ ...houseMeaning, synonyms: ['אֹהֶל', 'מִשְׁכָּן'] }, ...otherMeanings],
        },
      ],
    };
    renderLibrary({ getEntry: vi.fn(async () => house) });

    const heading = await screen.findByRole('heading', { name: 'בַּיִת' });
    // On the lemma's own line, not on a line below it
    expect(heading.parentElement).toHaveTextContent('בָּתִּים, בֵּית');
    // Each Hebrew word is a right-to-left run of its own, and the comma and space between two words
    // stand outside the runs, where the line's own direction places them
    const runs = [...document.querySelectorAll('[dir="auto"]')].map((run) => run.textContent);
    expect(runs).toEqual(
      expect.arrayContaining(['בָּתִּים', 'בֵּית', 'בנה', 'בן', 'אֹהֶל', 'מִשְׁכָּן']),
    );
    expect(runs.filter((run) => run?.includes(','))).toEqual([]);
    expect(screen.getByText('אֹהֶל').closest('div')).toHaveTextContent('אֹהֶל, מִשְׁכָּן');
    expect(screen.getByText('בנה').closest('div')).toHaveTextContent('בנה, בן');
  });

  it("names a domain's source domain only in its tooltip, before it", async () => {
    const [fatherMeaning, ...otherMeanings] = FATHER.forms[0].meanings;
    const father: LibraryEntry = {
      ...FATHER,
      forms: [
        {
          ...FATHER.forms[0],
          meanings: [
            {
              ...fatherMeaning,
              domains: [
                {
                  code: '001001003004',
                  label: 'Groups',
                  parentLabel: 'People',
                  parentCode: '001001003',
                },
              ],
              coreDomains: [],
            },
            ...otherMeanings,
          ],
        },
      ],
    };
    const { props } = renderLibrary({ getEntry: vi.fn(async () => father) });

    const groups = await screen.findByRole('button', { name: 'Groups' });
    expect(groups.parentElement).toHaveTextContent(/^Groups$/);
    expect(groups.title).toMatch(/^People > Groups\n/);
    expect(screen.queryByRole('button', { name: 'People' })).not.toBeInTheDocument();
    fireEvent.click(groups);
    await waitFor(() =>
      expect(props.getDomainMeanings).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'lexical', code: '001001003004', label: 'Groups' }),
      ),
    );
  });

  it('shows forms and valency, which are English, in the English font, and lemmas in the Hebrew one', async () => {
    const [houseMeaning] = HOUSE.forms[0].meanings;
    const house: LibraryEntry = {
      ...HOUSE,
      forms: [
        {
          ...HOUSE.forms[0],
          meanings: [
            {
              ...houseMeaning,
              forms: ['verb qal passive participle'],
              valency: ['X v'],
              collocations: ['אחז חֶרֶב'],
            },
          ],
        },
      ],
    };
    renderLibrary({ getEntry: vi.fn(async () => house) });

    expect((await screen.findByText('verb qal passive participle')).closest('[lang]')).toBeNull();
    expect(screen.getByText('X v').closest('[lang]')).toBeNull();
    expect(screen.getByText('אחז חֶרֶב').closest('[lang]')).toHaveAttribute('lang', 'hbo');
  });

  it('counts one occurrence and one meaning in context in the singular', async () => {
    // "honoured father" does not occur in Genesis 2:24, so it is offered behind the link
    const [fatherMeaning, ...otherMeanings] = FATHER.forms[0].meanings;
    const father: LibraryEntry = {
      ...FATHER,
      forms: [
        {
          ...FATHER.forms[0],
          meanings: [
            { ...fatherMeaning, contextualMeanings: fatherMeaning.contextualMeanings.slice(1) },
            ...otherMeanings,
          ],
        },
      ],
    };
    renderLibrary({ getEntry: vi.fn(async () => father) });

    expect(
      await screen.findByRole('button', { name: 'Show 1 meaning in context' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('1 occurrence').length).toBeGreaterThan(0);
    expect(screen.queryByText('1 occurrences')).not.toBeInTheDocument();
  });

  it('colours lexical domains green and contextual domains purple', async () => {
    renderLibrary({ getEntry: vi.fn(async () => FATHER) });

    expect(await screen.findByRole('button', { name: 'Family' })).toHaveClass(
      'tw:text-(--library-domain-lexical)',
    );
    expect(screen.getByRole('button', { name: 'Kinship' })).toHaveClass(
      'tw:text-(--library-domain-contextual)',
    );
  });

  it("puts a meaning's letter beside its first line, with the meaning indented beside it", async () => {
    renderLibrary({ getEntry: vi.fn(async () => FATHER) });

    await screen.findByRole('heading', { name: 'אָב' });
    const card = document.querySelector<HTMLElement>('[data-meaning-id="000001001001000"]');
    if (!card) throw new Error('No card for the first meaning');
    const letter = within(card).getByText('a');
    // The rest of the meaning is a column of its own beside the letter, starting with the glosses
    expect(letter.nextElementSibling).toHaveTextContent(/^father/);
  });

  it('puts the collocations first in a meaning, before its glosses', async () => {
    const [houseMeaning] = HOUSE.forms[0].meanings;
    const house: LibraryEntry = {
      ...HOUSE,
      forms: [{ ...HOUSE.forms[0], meanings: [{ ...houseMeaning, collocations: ['בֵּית אָב'] }] }],
    };
    renderLibrary({ getEntry: vi.fn(async () => house) });

    const collocation = await screen.findByText('בֵּית אָב');
    const gloss = screen.getByText('house');
    expect(collocation.compareDocumentPosition(gloss)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('hides a long list of synonyms or related names behind a link, and keeps a short one open', async () => {
    const [houseMeaning] = HOUSE.forms[0].meanings;
    const synonyms = ['א1', 'א2', 'א3', 'א4', 'א5', 'א6', 'א7', 'א8'];
    const house: LibraryEntry = {
      ...HOUSE,
      forms: [
        {
          ...HOUSE.forms[0],
          relatedNames: ['אֲבִיאֵל', 'אֲבִיגַיִל'],
          meanings: [{ ...houseMeaning, synonyms }],
        },
      ],
    };
    renderLibrary({ getEntry: vi.fn(async () => house) });

    const show = await screen.findByRole('button', { name: 'Show all 8' });
    expect(show).toHaveAttribute('aria-expanded', 'false');
    expect(show.parentElement).toHaveTextContent('Synonyms');
    const row = show.parentElement;
    expect(row).not.toHaveTextContent('א1');
    fireEvent.click(show);
    expect(row).toHaveTextContent('Synonyms: א1, א2, א3, א4, א5, א6, א7, א8 Hide');
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(row).not.toHaveTextContent('א1');

    // A short list stays open
    expect(screen.getByText('אֲבִיאֵל').closest('div')).toHaveTextContent(
      'Related names: אֲבִיאֵל, אֲבִיגַיִל',
    );
  });

  it('outlines no meaning when an entry is opened without a word', async () => {
    renderLibrary();
    // Opened without a word, it shows the verse's first entry
    expect(await screen.findByRole('heading', { name: 'בַּיִת' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'This verse' }));
    fireEvent.click(await screen.findByRole('button', { name: /בַּיִת/ }));
    expect(await screen.findByRole('heading', { name: 'בַּיִת' })).toBeInTheDocument();
    expect(document.querySelector('[data-used-here]')).toBeNull();
  });

  it('says so when the word has no entry of its own', async () => {
    renderLibrary({ wordRequest: request(1, 'הַ') });
    expect(await screen.findByText('הַ has no separate entry')).toBeInTheDocument();
  });

  it('opens each request once, and again when the same word is handed over anew', async () => {
    const { rerender, props } = renderLibrary({
      wordRequest: request(1, 'אָב', '00100202400010'),
    });
    await screen.findByRole('heading', { name: 'אָב' });
    rerender(<Library {...props} wordRequest={request(1, 'אָב', '00100202400010')} />);
    rerender(<Library {...props} wordRequest={request(2, 'אָב', '00100202400010')} />);
    await waitFor(() => expect(props.getWordTarget).toHaveBeenCalledTimes(2));
  });

  it('goes back and forward between what it has shown', async () => {
    const { rerender, props } = renderLibrary();
    await screen.findByRole('heading', { name: 'בַּיִת' });
    const back = screen.getByRole('button', { name: 'Back' });
    const forward = screen.getByRole('button', { name: 'Forward' });
    // The first entry replaces the start, so there is nothing to go back to yet
    expect(back).toBeDisabled();

    rerender(<Library {...props} wordRequest={request(1, 'אָב', '00100202400010')} />);
    await screen.findByRole('heading', { name: 'אָב' });
    expect(back).toBeEnabled();

    act(() => fireEvent.click(back));
    expect(await screen.findByRole('heading', { name: 'בַּיִת' })).toBeInTheDocument();
    expect(forward).toBeEnabled();
    act(() => fireEvent.click(forward));
    expect(await screen.findByRole('heading', { name: 'אָב' })).toBeInTheDocument();
  });

  it('goes to an occurrence when it is clicked', async () => {
    const { props } = renderLibrary({ wordRequest: request(1, 'אָב', '00100202400010') });
    const card = (await screen.findByText('ancestor')).closest('[data-meaning-id]');
    if (!(card instanceof HTMLElement)) throw new Error('No card for "ancestor"');
    fireEvent.click(within(card).getByRole('button', { name: '1 occurrence' }));
    fireEvent.click(within(card).getByRole('button', { name: /Genesis 2:24|GEN 2:24/ }));
    expect(props.onSelectOccurrence).toHaveBeenCalledWith(
      { book: 'GEN', chapterNum: 2, verseNum: 24 },
      { lexicon: 'SDBH', meaningId: '000001001002000', book: 'GEN', chapter: 2, verse: 24 },
    );
  });

  it('lists occurrences compactly, each verse a link to it', async () => {
    const { props } = renderLibrary();
    const card = (await screen.findByText('house')).closest('[data-meaning-id]');
    if (!(card instanceof HTMLElement)) throw new Error('No card for "house"');
    fireEvent.click(within(card).getByRole('button', { name: '5 occurrences' }));
    expect(card).toHaveTextContent('Genesis 32:26, 32–33; Exodus 28:42; 32:27');
    // A link covers as much of the reference as it alone stands for
    const linkText = (name: string) => within(card).getByRole('button', { name }).textContent;
    expect(linkText('Genesis 32:26')).toBe('Genesis 32:26');
    expect(linkText('Genesis 32:32')).toBe('32');
    expect(linkText('Genesis 32:33')).toBe('33');
    expect(linkText('Exodus 28:42')).toBe('Exodus 28:42');
    expect(linkText('Exodus 32:27')).toBe('32:27');
    fireEvent.click(within(card).getByRole('button', { name: 'Genesis 32:33' }));
    expect(props.onSelectOccurrence).toHaveBeenCalledWith(
      { book: 'GEN', chapterNum: 32, verseNum: 33 },
      { lexicon: 'SDBH', meaningId: '000002001001000', book: 'GEN', chapter: 32, verse: 33 },
    );
  });

  // The same in Simple and Power mode
  describe('meanings in context', () => {
    it('shows only the contextual meanings that occur in the verse, with a link to show all', async () => {
      renderLibrary({ wordRequest: request(1, 'אָב', '00100202400010') });

      expect(await screen.findByText('human father')).toBeInTheDocument();
      expect(screen.queryByText('honoured father')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Show all 2 meanings in context' }));
      expect(screen.getByText('honoured father')).toBeInTheDocument();
      expect(screen.getByText('human father')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /^Show only those in / }));
      expect(screen.queryByText('honoured father')).not.toBeInTheDocument();
    });

    it('marks every meaning in context that the verse is listed under as used here, and no other', async () => {
      const [fatherMeaning, ...otherMeanings] = FATHER.forms[0].meanings;
      const [humanFather, honouredFather] = fatherMeaning.contextualMeanings;
      const father: LibraryEntry = {
        ...FATHER,
        forms: [
          {
            ...FATHER.forms[0],
            meanings: [
              {
                ...fatherMeaning,
                contextualMeanings: [
                  humanFather,
                  {
                    ...honouredFather,
                    occurrences: [
                      ...honouredFather.occurrences,
                      { book: 'GEN', chapter: 2, verse: 24 },
                    ],
                  },
                  meaning('000001001001003', 'father of a nation', {
                    kind: 'CON',
                    occurrences: [{ book: 'EXO', chapter: 20, verse: 12 }],
                  }),
                ],
              },
              ...otherMeanings,
            ],
          },
        ],
      };
      // The word uses "human father"; the verse is also listed under "honoured father"
      renderLibrary({
        getEntry: vi.fn(async () => father),
        wordRequest: request(1, 'אָב', '00100202400010'),
      });

      await screen.findByText('human father');
      const usedHere = () =>
        [...document.querySelectorAll('[data-used-here]')].map((element) =>
          element.getAttribute('data-meaning-id'),
        );
      fireEvent.click(screen.getByRole('button', { name: 'Show all 3 meanings in context' }));
      // The lexical meaning the word uses, and both of its meanings in context listed under this
      // verse; not the one listed elsewhere, nor another lexical meaning listed under this verse
      expect(usedHere().sort()).toEqual(['000001001001000', '000001001001001', '000001001001002']);
    });

    it('follows the verse in focus', async () => {
      const { rerender, props } = renderLibrary({
        wordRequest: request(1, 'אָב', '00100202400010'),
      });
      await screen.findByText('human father');
      const exodus = { book: 'EXO', chapterNum: 20, verseNum: 12 };
      rerender(<Library {...props} scrRef={exodus} sourceTextScrRef={exodus} />);
      expect(await screen.findByText('honoured father')).toBeInTheDocument();
      // The contextual meaning the word uses stays, although it is not in this verse
      expect(screen.getByText('human father')).toBeInTheDocument();
    });

    it('offers only the link when no contextual meaning occurs in the verse', async () => {
      // This word uses the lexical meaning only, so no contextual meaning is kept for it
      renderLibrary({
        scrRef: { book: 'LEV', chapterNum: 1, verseNum: 1 },
        wordRequest: request(1, 'אָב', '00100202400099'),
      });
      await screen.findByRole('heading', { name: 'אָב' });
      expect(screen.queryByText('human father')).not.toBeInTheDocument();
      expect(screen.queryByText('honoured father')).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Show all 2 meanings in context' }),
      ).toBeInTheDocument();
    });
  });

  describe('across versifications', () => {
    it("reads the dictionary in the Source text's numbering and shows the verse in the user's", async () => {
      // In this test's versifications, Exodus 20:11 for the user is 20:12 in the Source text
      const { props } = renderLibrary({
        scrRef: { book: 'EXO', chapterNum: 20, verseNum: 11 },
        sourceTextScrRef: { book: 'EXO', chapterNum: 20, verseNum: 12 },
        wordRequest: request(1, 'אָב', '00100202400099'),
      });

      expect(await screen.findByText('honoured father')).toBeInTheDocument();
      expect(screen.queryByText('human father')).not.toBeInTheDocument();
      expect(props.getVerseEntries).toHaveBeenCalledWith({ book: 'EXO', chapter: 20, verse: 12 });
      expect(props.getVerseEntries).not.toHaveBeenCalledWith(
        expect.objectContaining({ verse: 11 }),
      );
      fireEvent.click(screen.getByRole('button', { name: 'Show all 2 meanings in context' }));
      expect(
        screen.getByRole('button', { name: /^Show only those in (Exodus|EXO) 20:11$/ }),
      ).toBeInTheDocument();
    });

    it('waits for the verse to be converted before reading it', async () => {
      const { props, rerender } = renderLibrary({ sourceTextScrRef: undefined });
      await act(async () => {});
      expect(props.getVerseEntries).not.toHaveBeenCalled();

      rerender(
        <Library {...props} sourceTextScrRef={{ book: 'GEN', chapterNum: 2, verseNum: 24 }} />,
      );
      expect(await screen.findByRole('heading', { name: 'בַּיִת' })).toBeInTheDocument();
      expect(props.getVerseEntries).toHaveBeenCalledWith({ book: 'GEN', chapter: 2, verse: 24 });
    });
  });

  describe('domains', () => {
    it("lists a lexical domain's entries and meanings, widens to the domain above, and opens an entry", async () => {
      const { props } = renderLibrary({ wordRequest: request(1, 'אָב', '00100202400010') });
      fireEvent.click(await screen.findByRole('button', { name: 'Family' }));

      expect(await screen.findByRole('heading', { name: 'Family' })).toBeInTheDocument();
      expect(screen.getByText('Lexical domain')).toBeInTheDocument();
      expect(screen.getByText('2 meanings')).toBeInTheDocument();
      expect(props.getDomainMeanings).toHaveBeenCalledWith({
        ...LEXICAL_FAMILY,
        start: 0,
        count: 100,
      });

      fireEvent.click(screen.getByRole('button', { name: 'Events' }));
      await waitFor(() =>
        expect(props.getDomainMeanings).toHaveBeenCalledWith(
          expect.objectContaining({ code: '002', kind: 'lexical' }),
        ),
      );

      fireEvent.click(await screen.findByRole('button', { name: /בַּיִת/ }));
      expect(await screen.findByRole('heading', { name: 'בַּיִת' })).toBeInTheDocument();
    });

    it('shows a domain picked in an entry under All entries, as a filter that can be removed', async () => {
      const { props } = renderLibrary({ wordRequest: request(1, 'אָב', '00100202400010') });
      fireEvent.click(await screen.findByRole('button', { name: 'Family' }));
      expect(await screen.findByRole('heading', { name: 'Family' })).toHaveClass(
        'tw:text-(--library-domain-lexical)',
      );
      expect(screen.getByRole('button', { name: 'Events' })).toHaveClass(
        'tw:text-(--library-domain-lexical)',
      );
      expect(screen.getByRole('button', { name: 'All entries' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getByRole('button', { name: 'Domains' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );

      // The search box narrows the domain's entries
      fireEvent.change(screen.getByPlaceholderText('Find a lemma'), { target: { value: 'ב' } });
      await waitFor(() =>
        expect(props.getDomainMeanings).toHaveBeenLastCalledWith(
          expect.objectContaining({ ...LEXICAL_FAMILY, filter: 'ב' }),
        ),
      );

      fireEvent.click(
        screen.getByRole('button', { name: 'Show all entries, not only those in Family' }),
      );
      await waitFor(() =>
        expect(props.getEntryList).toHaveBeenLastCalledWith(
          expect.objectContaining({ lexicon: 'SDBH', filter: 'ב' }),
        ),
      );
      expect(screen.queryByRole('heading', { name: 'Family' })).not.toBeInTheDocument();
    });

    it('keeps the Domains list when a domain is picked in an entry', async () => {
      renderLibrary({ wordRequest: request(1, 'אָב', '00100202400010') });
      fireEvent.click(await screen.findByRole('button', { name: 'Domains' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Show the domains under Events' }));
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Family' }));
      expect(await screen.findByRole('heading', { name: 'Family' })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Domains' }));
      expect(await screen.findByText('Lexical domains')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Family/ })).toBeInTheDocument();
    });

    it("searches a core domain and a contextual meaning's domain as contextual domains", async () => {
      const { props } = renderLibrary({ wordRequest: request(1, 'אָב', '00100202400010') });
      fireEvent.click(await screen.findByRole('button', { name: 'Kinship' }));
      expect(await screen.findByText('Contextual domain')).toBeInTheDocument();
      expect(props.getDomainMeanings).toHaveBeenLastCalledWith(
        expect.objectContaining({ kind: 'contextual', code: '097', label: 'Kinship' }),
      );

      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      // The word uses "human father", so its contextual meanings are unfolded
      fireEvent.click(await screen.findByRole('button', { name: 'Human' }));
      await waitFor(() =>
        expect(props.getDomainMeanings).toHaveBeenLastCalledWith(
          expect.objectContaining({ kind: 'contextual', code: '084', label: 'Human' }),
        ),
      );
    });

    it("outlines the meanings in a domain when an entry is opened from the domain's list", async () => {
      renderLibrary({ wordRequest: request(1, 'אָב', '00100202400010') });
      fireEvent.click(await screen.findByRole('button', { name: 'Family' }));
      fireEvent.click(await screen.findByRole('button', { name: /אָב/ }));
      await screen.findByRole('heading', { name: 'אָב' });

      const inDomain = [...document.querySelectorAll<HTMLElement>('[data-in-domain]')];
      expect(inDomain.map((element) => element.getAttribute('data-meaning-id'))).toEqual([
        '000001001001000',
      ]);
      expect(inDomain[0]).toHaveClass('tw:border-(--library-domain-lexical-border)');
      expect(within(inDomain[0]).getAllByText('In Family')[0]).toBeInTheDocument();
      // Opened from the list, not from a word: nothing is marked as used here
      expect(document.querySelector('[data-used-here]')).toBeNull();
    });

    it('outlines a lexical meaning whose core domain is the contextual domain', async () => {
      renderLibrary();
      fireEvent.click(await screen.findByRole('button', { name: 'Domains' }));
      fireEvent.click(await screen.findByRole('button', { name: /^Kinship/ }));
      fireEvent.click(await screen.findByRole('button', { name: /אָב/ }));
      await screen.findByRole('heading', { name: 'אָב' });

      const inDomain = [...document.querySelectorAll('[data-in-domain]')];
      expect(inDomain.map((element) => element.getAttribute('data-meaning-id'))).toEqual([
        '000001001001000',
      ]);
      expect(inDomain[0]).toHaveClass('tw:border-(--library-domain-contextual-border)');
    });

    it('shows and outlines a meaning in context in the domain, even where the verse does not list it', async () => {
      const scrRef = { book: 'GEN', chapterNum: 1, verseNum: 1 };
      renderLibrary({ scrRef, sourceTextScrRef: scrRef });
      fireEvent.click(await screen.findByRole('button', { name: 'Domains' }));
      fireEvent.click(await screen.findByRole('button', { name: /^Human/ }));
      fireEvent.click(await screen.findByRole('button', { name: /אָב/ }));
      await screen.findByRole('heading', { name: 'אָב' });

      const humanFather = screen
        .getByText('human father')
        .closest<HTMLElement>('[data-meaning-id]');
      if (!humanFather) throw new Error('No meaning for "human father"');
      expect(humanFather).toHaveAttribute('data-in-domain');
      expect(within(humanFather).getByText('In Human')).toBeInTheDocument();
      // The other meaning in context is neither in the domain nor in this verse
      expect(screen.queryByText('honoured father')).not.toBeInTheDocument();
      expect(screen.getByText('father').closest('[data-meaning-id]')).not.toHaveAttribute(
        'data-in-domain',
      );
    });

    it('links a meaning only to the deepest of its lexical domains', async () => {
      renderLibrary({ wordRequest: request(1, 'אָב', '00100202400010') });
      const card = (await screen.findByText('father')).closest('[data-meaning-id]');
      if (!(card instanceof HTMLElement)) throw new Error('No card for "father"');
      expect(within(card).getByRole('button', { name: 'Family' })).toBeInTheDocument();
      expect(within(card).queryByRole('button', { name: 'Events' })).not.toBeInTheDocument();
    });

    it('shows the top level of the lexical domains and opens a level to show the domains under it', async () => {
      renderLibrary();
      fireEvent.click(await screen.findByRole('button', { name: 'Domains' }));
      expect(await screen.findByRole('button', { name: /^Events/ })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Family/ })).not.toBeInTheDocument();

      const open = screen.getByRole('button', { name: 'Show the domains under Events' });
      expect(open).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(open);
      expect(screen.getByRole('button', { name: /^Family/ })).toBeInTheDocument();

      // The open levels are kept while the user looks into a domain
      fireEvent.click(screen.getByRole('button', { name: /^Family/ }));
      expect(await screen.findByRole('heading', { name: 'Family' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(await screen.findByRole('button', { name: /^Family/ })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Hide the domains under Events' }));
      expect(screen.queryByRole('button', { name: /^Family/ })).not.toBeInTheDocument();
    });

    it('folds the contextual domains away and back', async () => {
      renderLibrary();
      fireEvent.click(await screen.findByRole('button', { name: 'Domains' }));
      const heading = await screen.findByRole('button', { name: /Contextual domains/ });
      expect(heading).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('button', { name: /^Kinship/ })).toBeInTheDocument();

      fireEvent.click(heading);
      expect(screen.queryByRole('button', { name: /^Kinship/ })).not.toBeInTheDocument();
      fireEvent.click(heading);
      expect(screen.getByRole('button', { name: /^Kinship/ })).toBeInTheDocument();
    });

    it("lists a lexicon's domains from the toolbar, filters them, and goes back to the list", async () => {
      const { props } = renderLibrary();
      fireEvent.click(await screen.findByRole('button', { name: 'Domains' }));

      expect(await screen.findByText('Lexical domains')).toBeInTheDocument();
      expect(screen.getByText('Contextual domains')).toBeInTheDocument();
      expect(props.getDomains).toHaveBeenCalledWith('SDBH');
      expect(screen.getByRole('button', { name: /^Events/ })).toBeInTheDocument();

      fireEvent.change(screen.getByPlaceholderText('Find a domain'), { target: { value: 'kin' } });
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: /^Events/ })).not.toBeInTheDocument(),
      );
      expect(screen.queryByText('Lexical domains')).not.toBeInTheDocument();

      // Coloured by kind, as in an entry
      expect(screen.getByText('Kinship')).toHaveClass('tw:text-(--library-domain-contextual)');
      fireEvent.click(screen.getByRole('button', { name: /Kinship/ }));
      expect(await screen.findByRole('heading', { name: 'Kinship' })).toHaveClass(
        'tw:text-(--library-domain-contextual)',
      );
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(await screen.findByText('Contextual domains')).toBeInTheDocument();
      // The list is read once per lexicon
      expect(props.getDomains).toHaveBeenCalledTimes(1);
    });
  });

  it('offers the Dictionary and six tabs to come, without Study Bible or other lexicons', async () => {
    renderLibrary();
    const tabs = await screen.findAllByRole('tab');
    expect(tabs).toHaveLength(7);
    expect(tabs.filter((tab) => !tab.hasAttribute('disabled'))).toHaveLength(1);
  });

  it('says when the dictionary is not installed', async () => {
    renderLibrary({ packageInfo: { isAvailable: false, lexicons: [] } });
    expect(await screen.findByText('The dictionary is not installed.')).toBeInTheDocument();
  });

  describe('encyclopedia', () => {
    function openEncyclopediaTab() {
      fireEvent.mouseDown(screen.getByRole('tab', { name: /Encyclopedia/ }), { button: 0 });
    }

    it('is greyed out without an Encyclopedia package', () => {
      renderLibrary();
      expect(screen.getByRole('tab', { name: /Encyclopedia/ })).toBeDisabled();
    });

    it("lists the word's and the passage's articles in groups, and opens one", async () => {
      const groups: EncyclopediaGroups = {
        word: [
          articleSummary('FAUNA', '2.3.1', 'Baboon', {
            path: ['Mammals', 'Apes'],
            lemmas: ['קוֹף'],
            thumbnailUrl: 'papi-extension://x/thumbnails/baboon.webp',
          }),
        ],
        verse: [articleSummary('REALIA', '4', 'Altar')],
        chapter: [],
        book: Array.from({ length: 7 }, (_, index) =>
          articleSummary('REALIA', `5.${index}`, `Tool ${index}`),
        ),
      };
      const { props } = renderLibrary({
        encyclopediaInfo: { isAvailable: true, language: 'en', handbooks: HANDBOOKS },
        getEncyclopediaGroups: vi.fn(async () => groups),
      });
      // The word and verse groups are counted on the tab
      await waitFor(() =>
        expect(screen.getByRole('tab', { name: /Encyclopedia/ })).toHaveTextContent('2'),
      );
      // The entry the Dictionary tab shows names the word
      await waitFor(() =>
        expect(props.getEncyclopediaGroups).toHaveBeenLastCalledWith({
          book: 'GEN',
          chapter: 2,
          verse: 24,
          entry: { lexicon: 'SDBH', entryId: HOUSE.entryId },
        }),
      );
      openEncyclopediaTab();

      const word = await screen.findByRole('region', { name: 'This word' });
      expect(within(word).getByText('Fauna › Mammals › Apes')).toBeInTheDocument();
      expect(within(word).getByText('קוֹף')).toHaveAttribute('lang', 'hbo');
      expect(screen.queryByRole('region', { name: 'This chapter' })).not.toBeInTheDocument();
      // A long group shows its first five, then the rest on request
      const book = screen.getByRole('region', { name: 'This book' });
      expect(within(book).getAllByRole('listitem')).toHaveLength(5);
      fireEvent.click(within(book).getByRole('button', { name: 'Show all 7' }));
      expect(within(book).getAllByRole('listitem')).toHaveLength(7);

      // Details is greyed out until an article has been opened
      expect(screen.getByRole('button', { name: 'Details' })).toBeDisabled();
      fireEvent.click(within(word).getByRole('button', { name: /Baboon/ }));
      expect(
        await screen.findByRole('heading', { name: 'Article FAUNA 2.3.1' }),
      ).toBeInTheDocument();
      expect(props.getEncyclopediaArticle).toHaveBeenCalledWith({
        handbook: 'FAUNA',
        articleKey: '2.3.1',
      });
      expect(screen.getByRole('button', { name: 'Details' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );

      // Back returns to the list, and Details to the article opened last
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(await screen.findByRole('region', { name: 'This word' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Details' }));
      expect(
        await screen.findByRole('heading', { name: 'Article FAUNA 2.3.1' }),
      ).toBeInTheDocument();
    });

    it("follows an article's verse and article links in Details", async () => {
      const groups: EncyclopediaGroups = {
        ...NO_ARTICLES,
        verse: [articleSummary('FAUNA', '2.2', 'Deer')],
      };
      const { props } = renderLibrary({
        encyclopediaInfo: { isAvailable: true, language: 'en', handbooks: HANDBOOKS },
        getEncyclopediaGroups: vi.fn(async () => groups),
      });
      openEncyclopediaTab();
      fireEvent.click(await screen.findByRole('button', { name: /Deer/ }));
      await screen.findByRole('heading', { name: 'Article FAUNA 2.2' });

      fireEvent.click(screen.getByRole('button', { name: /3:1/ }));
      // Names the article too, so Source Language Tools can point out its words in the verse
      expect(props.onSelectOccurrence).toHaveBeenCalledWith(
        { book: 'GEN', chapterNum: 3, verseNum: 1 },
        expect.objectContaining({
          handbook: 'FAUNA',
          articleKey: '2.2',
          first: expect.objectContaining({ book: 'GEN', chapter: 3, verse: 1 }),
        }),
      );

      fireEvent.click(screen.getByRole('button', { name: 'the altar' }));
      expect(await screen.findByRole('heading', { name: 'Article REALIA 4' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(await screen.findByRole('heading', { name: 'Article FAUNA 2.2' })).toBeInTheDocument();
    });

    it('says when an article cannot be found', async () => {
      renderLibrary({
        encyclopediaInfo: { isAvailable: true, language: 'en', handbooks: HANDBOOKS },
        getEncyclopediaGroups: vi.fn(async () => ({
          ...NO_ARTICLES,
          verse: [articleSummary('FAUNA', '9', 'Gone')],
        })),
        getEncyclopediaArticle: vi.fn(async () => undefined),
      });
      openEncyclopediaTab();
      fireEvent.click(await screen.findByRole('button', { name: /Gone/ }));
      expect(await screen.findByText('This article could not be found.')).toBeInTheDocument();
    });

    it('says when nothing is linked to the passage', async () => {
      renderLibrary({
        encyclopediaInfo: { isAvailable: true, language: 'en', handbooks: HANDBOOKS },
      });
      openEncyclopediaTab();
      expect(
        await screen.findByText('No articles are linked to Genesis 2:24, its chapter or its book.'),
      ).toBeInTheDocument();
    });

    it("shows a Handbook's contents as a tree whose levels open one at a time", async () => {
      const { props } = renderLibrary({
        encyclopediaInfo: { isAvailable: true, language: 'en', handbooks: HANDBOOKS },
        getEncyclopediaContents: vi.fn(async (handbook: string) =>
          handbook === 'FAUNA'
            ? [
                { articleKey: '2', parentKey: '', depth: 0, title: 'Mammals' },
                { articleKey: '2.3', parentKey: '2', depth: 1, title: 'Apes' },
                { articleKey: '2.3.1', parentKey: '2.3', depth: 2, title: 'Baboon' },
              ]
            : [{ articleKey: '4', parentKey: '', depth: 0, title: 'Altar' }],
        ),
      });
      openEncyclopediaTab();
      fireEvent.click(await screen.findByRole('button', { name: 'Contents' }));

      expect(await screen.findByText('Mammals')).toBeInTheDocument();
      expect(screen.queryByText('Apes')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Show the topics under Mammals' }));
      fireEvent.click(screen.getByRole('button', { name: 'Show the topics under Apes' }));
      fireEvent.click(screen.getByText('Baboon'));
      expect(
        await screen.findByRole('heading', { name: 'Article FAUNA 2.3.1' }),
      ).toBeInTheDocument();

      // Back returns to the tree as it was left; closing a level hides everything under it
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(await screen.findByText('Baboon')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Hide the topics under Mammals' }));
      expect(screen.queryByText('Baboon')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('radio', { name: 'Realia' }));
      expect(await screen.findByText('Altar')).toBeInTheDocument();
      expect(props.getEncyclopediaContents).toHaveBeenCalledWith('REALIA');
    });
  });

  describe('images and maps', () => {
    function openTab(name: RegExp) {
      fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });
    }

    it('are greyed out without an Image set package', () => {
      renderLibrary();
      expect(screen.getByRole('tab', { name: /Images/ })).toBeDisabled();
      expect(screen.getByRole('tab', { name: /Maps/ })).toBeDisabled();
    });

    it("list the word's and the passage's images, and open one in Details", async () => {
      const groups: ImageGroups = {
        ...NO_IMAGES,
        word: [imageSummary('WEB-0100_dove', 'Dove')],
        verse: [imageSummary('WEB-0200_raven', 'Raven')],
        book: Array.from({ length: 6 }, (_, index) =>
          imageSummary(`WEB-03${index}`, `Bird ${index}`),
        ),
      };
      const { props } = renderLibrary({
        imageSetInfo: IMAGE_SET,
        languages: ['es', 'en'],
        getImageGroups: vi.fn(async ({ kind }) => (kind === 'images' ? groups : NO_IMAGES)),
      });
      await waitFor(() =>
        expect(screen.getByRole('tab', { name: /Images/ })).toHaveTextContent('2'),
      );
      await waitFor(() =>
        expect(props.getImageGroups).toHaveBeenCalledWith({
          kind: 'images',
          book: 'GEN',
          chapter: 2,
          verse: 24,
          languages: ['es', 'en'],
          entry: { lexicon: 'SDBH', entryId: HOUSE.entryId },
        }),
      );
      openTab(/Images/);

      const word = await screen.findByRole('region', { name: 'This word' });
      const book = screen.getByRole('region', { name: 'This book' });
      expect(within(book).getAllByRole('listitem')).toHaveLength(5);
      expect(screen.getByRole('button', { name: 'Details' })).toBeDisabled();

      fireEvent.click(within(word).getByRole('button', { name: /Dove/ }));
      expect(
        await screen.findByRole('heading', { name: 'Image WEB-0100_dove' }),
      ).toBeInTheDocument();
      expect(props.getImageDetails).toHaveBeenCalledWith('WEB-0100_dove', ['es', 'en']);
      expect(screen.getByText('CC0, Pixabay')).toBeInTheDocument();
      expect(screen.getByText('περιστερά')).toBeInTheDocument();

      // Compact as the dictionary's occurrences: two words of one verse make one link, and the
      // book and chapter are named once
      const references = screen.getByText('Bible references').nextElementSibling;
      expect(references).toHaveTextContent('Genesis 8:8, 10–11');
      expect(screen.getAllByRole('button', { name: 'Genesis 8:8' })).toHaveLength(1);
      fireEvent.click(screen.getByRole('button', { name: 'Genesis 8:10' }));
      expect(props.onSelectOccurrence).toHaveBeenCalledWith({
        book: 'GEN',
        chapterNum: 8,
        verseNum: 10,
      });
      fireEvent.click(screen.getByRole('button', { name: 'Genesis 8:11' }));
      expect(props.onSelectOccurrence).toHaveBeenLastCalledWith({
        book: 'GEN',
        chapterNum: 8,
        verseNum: 11,
      });

      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(await screen.findByRole('region', { name: 'This word' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Details' }));
      expect(
        await screen.findByRole('heading', { name: 'Image WEB-0100_dove' }),
      ).toBeInTheDocument();
    });

    it('shows a placeholder with the copyright when the picture cannot be loaded', async () => {
      renderLibrary({
        imageSetInfo: IMAGE_SET,
        getImageGroups: vi.fn(async () => ({
          ...NO_IMAGES,
          verse: [imageSummary('WEB-0100_dove', 'Dove')],
        })),
      });
      openTab(/Images/);
      fireEvent.click(await screen.findByRole('button', { name: /Dove/ }));
      const picture = await screen.findByRole('img', { name: 'Image WEB-0100_dove' });
      fireEvent.error(picture);
      const placeholder = screen.getByRole('img', { name: 'Image WEB-0100_dove' });
      expect(placeholder.tagName).toBe('DIV');
      expect(placeholder).toHaveTextContent('This image is not available yet.');
      expect(placeholder).toHaveStyle({ aspectRatio: '1200 / 800' });
      expect(screen.getByText('CC0, Pixabay')).toBeInTheDocument();
    });

    it("keep the Maps tab's own groups and say when no map is linked", async () => {
      const { props } = renderLibrary({ imageSetInfo: IMAGE_SET });
      openTab(/Maps/);
      expect(
        await screen.findByText('No maps are linked to Genesis 2:24, its chapter or its book.'),
      ).toBeInTheDocument();
      expect(props.getImageGroups).toHaveBeenCalledWith(expect.objectContaining({ kind: 'maps' }));
    });

    it('says when an image cannot be found', async () => {
      renderLibrary({
        imageSetInfo: IMAGE_SET,
        getImageGroups: vi.fn(async () => ({ ...NO_IMAGES, verse: [imageSummary('X-1', 'Gone')] })),
        getImageDetails: vi.fn(async () => undefined),
      });
      openTab(/Images/);
      fireEvent.click(await screen.findByRole('button', { name: /Gone/ }));
      expect(await screen.findByText('This image could not be found.')).toBeInTheDocument();
    });
  });

  describe('textual notes', () => {
    const NOTES_INFO = { isAvailable: true, noteCount: 4515 };

    function openNotesTab() {
      fireEvent.mouseDown(screen.getByRole('tab', { name: /Textual notes/ }), { button: 0 });
    }

    it('are greyed out without a Textual notes package', () => {
      renderLibrary();
      expect(screen.getByRole('tab', { name: /Textual notes/ })).toBeDisabled();
    });

    it("count the clicked word's and the verse's notes, and open one in Details", async () => {
      const groups: TextualNoteGroups = {
        ...NO_NOTES,
        word: [noteSummary('00010')],
        verse: [noteSummary('00011')],
        book: Array.from({ length: 6 }, (_, index) =>
          noteSummary(`0002${index}`, { chapter: 3, lastChapter: 3, verse: index + 1 }),
        ),
      };
      const { props } = renderLibrary({
        textualNotesInfo: NOTES_INFO,
        wordRequest: request(1, 'אָב', '00100202400010'),
        getTextualNoteGroups: vi.fn(async () => groups),
      });
      await waitFor(() =>
        expect(screen.getByRole('tab', { name: /Textual notes/ })).toHaveTextContent('2'),
      );
      expect(props.getTextualNoteGroups).toHaveBeenCalledWith(
        expect.objectContaining({
          book: 'GEN',
          chapter: 2,
          verse: 24,
          marbleWordId: '00100202400010',
        }),
      );
      openNotesTab();

      const word = await screen.findByRole('region', { name: 'This word' });
      const book = screen.getByRole('region', { name: 'This book' });
      expect(within(book).getAllByRole('listitem')).toHaveLength(5);
      expect(within(word).getByText('וְדָבַק')).toBeInTheDocument();
      // A summary is one line: the suggestion is left for Details
      expect(within(word).getByText(/Genesis 2:24/)).toBeInTheDocument();
      expect(screen.queryByText('Suggestion 00010')).not.toBeInTheDocument();

      fireEvent.click(within(word).getByRole('button', { name: /Genesis 2:24/ }));
      expect(props.onPickNote).toHaveBeenCalledWith('00010');
      expect(await screen.findByText('and he will cling')).toBeInTheDocument();
      expect(props.getTextualNote).toHaveBeenCalledWith('00010', ['en']);
      // The versions' renderings are a table: one row per version, the version naming the row
      expect(screen.getByRole('rowheader', { name: 'RSV' })).toBeInTheDocument();
      expect(screen.getByRole('row', { name: 'RSV cleaves' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Rating B' })).toBeInTheDocument();

      // A factor with a number links to its explanation; its tooltip is the explanation's text
      const factor = screen.getByRole('button', { name: '4' });
      expect(factor).toHaveAttribute('title', expect.stringContaining('The easier reading'));
      fireEvent.click(factor);
      expect(await screen.findByText('The easier reading came later.')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
      expect(await screen.findByText('and he will cling')).toBeInTheDocument();
    });

    it('say they cover the Old Testament only in a New Testament book', async () => {
      const { props } = renderLibrary({
        textualNotesInfo: NOTES_INFO,
        scrRef: { book: 'MAT', chapterNum: 1, verseNum: 1 },
      });
      openNotesTab();
      expect(
        await screen.findByText('The Textual notes cover the Old Testament only.'),
      ).toBeInTheDocument();
      expect(props.getTextualNoteGroups).not.toHaveBeenCalled();
    });
  });
});
