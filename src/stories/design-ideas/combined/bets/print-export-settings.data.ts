/**
 * Data for the Print and export bet's Export to PDF dialog: the PTXprint settings it shows (tabs,
 * groups and settings, each with the view level it first shows at), the saved configurations, the
 * project's Scripture reference format and the range parser that follows it.
 *
 * The settings come from the Export to PDF sketch's PTXprint data, less what that sketch's decision
 * log leaves out (the Basic tab, the Printers tab, the cover wizard, the Strong's index,
 * Transcelerator, custom scripts, the Help tab's tools and the Select font steps).
 */
import {
  COMBINED_BOOK_NAME,
  COMBINED_PROJECT_SHORT_NAME,
  GENESIS_VERSE_COUNTS,
} from '../combined-text.data';

/** The project's short name, as the dialog's title and the PDF's file name show it. */
export const PRINT_PROJECT_SHORT_NAME = COMBINED_PROJECT_SHORT_NAME;

/** View levels, from fewest settings shown to all of them. */
export type ViewLevel = 2 | 4 | 5 | 6;

export const VIEW_LEVELS: readonly { level: ViewLevel; name: string }[] = [
  { level: 2, name: 'Mini' },
  { level: 4, name: 'Basic' },
  { level: 5, name: 'Regular' },
  { level: 6, name: 'Full' },
];

export function viewLevelName(level: ViewLevel): string {
  return VIEW_LEVELS.find((entry) => entry.level === level)?.name ?? '';
}

/** How a setting is drawn: f is a field, c a checkbox, r a radio button, b a button. */
type SettingKind = 'f' | 'c' | 'r' | 'b';

export type SettingType = 'button' | 'checkbox' | 'radio' | 'select' | 'number' | 'text';

export type PrintSetting = {
  id: string;
  tab: string;
  group: string;
  label: string;
  /** The view level it first shows at: the highest of its own, its group's and its tab's. */
  level: ViewLevel;
  type: SettingType;
  options?: readonly string[];
};

export type PrintSettingGroup = { name: string; level: ViewLevel; settings: PrintSetting[] };
export type PrintSettingTab = { name: string; level: ViewLevel; groups: PrintSettingGroup[] };

type RawSetting = readonly [label: string, level: ViewLevel, kind: SettingKind, id?: string];
type RawGroup = readonly [name: string, level: ViewLevel, settings: readonly RawSetting[]];
type RawTab = readonly [name: string, level: ViewLevel, groups: readonly RawGroup[]];

const RAW_TABS: readonly RawTab[] = [
  [
    'Layout',
    2,
    [
      [
        'Page setup',
        2,
        [
          ['Page size', 2, 'f', 'size'],
          ['Base font size (pt)', 2, 'f', 'fontSize'],
          ['Base line spacing (pt)', 4, 'f', 'spacing'],
          ['Binding gutter (mm)', 4, 'c'],
          ['Fill columns', 4, 'c'],
          ['Mirror pages', 4, 'c'],
          ['Lines per page', 5, 'f'],
          ['Outer gutter', 5, 'c'],
          ['Lock ratio', 5, 'c'],
          ['Base indent', 5, 'f'],
          ['Notelines', 5, 'c'],
          ['Margin notes col width (mm)', 5, 'c'],
          ['Margin notes on left/inner', 5, 'c'],
        ],
      ],
      [
        'Two column layout',
        2,
        [
          ['Two columns', 2, 'c', 'columns'],
          ['Vertical rule in gutter', 2, 'c', 'rule'],
          ['Gutter width (mm)', 4, 'f', 'gutter'],
          ['Allow unbalanced columns', 4, 'c'],
          ['Adjust top (pt)', 5, 'f'],
          ['Thickness of rule (pt)', 5, 'f'],
        ],
      ],
      [
        'Margins',
        4,
        [
          ['Side margin width (mm)', 4, 'f', 'side'],
          ['Start of page to top of text (mm)', 4, 'f', 'top'],
          ['Horizontal rule', 4, 'c'],
          ['Space between rule and top of text (pt)', 4, 'f'],
          ['Bottom of text to end of page (mm)', 4, 'f'],
          ['Place footer text above the bottom margin', 5, 'c'],
          ['Bottom of header to top of text (pt)', 5, 'f'],
          ['Bottom of text to top of footer (pt)', 5, 'f'],
        ],
      ],
    ],
  ],
  [
    'Fonts+script',
    2,
    [
      [
        'Font configuration',
        2,
        [
          ['Body text (regular)', 2, 'f', 'font'],
          ['Enable colored text (as specified in stylesheet)', 5, 'c'],
          ['Script for numbers…', 5, 'b'],
        ],
      ],
      [
        'Writing system',
        4,
        [
          ['Text flow direction', 4, 'f'],
          ['Text script', 4, 'f'],
          ['Complex scripts', 4, 'f'],
          ['Additional script settings…', 4, 'b'],
          ['Specify line break locale', 5, 'c'],
          ['RTL book binding', 5, 'c'],
        ],
      ],
      [
        'Use fallback font',
        5,
        [
          ['Font to display any missing characters', 5, 'f'],
          ['Find missing characters', 5, 'b'],
        ],
      ],
      [
        'Hyphenation',
        5,
        [
          ['Hyphenate', 5, 'c', 'hyphenate'],
          ["Omit '-' hyphen", 5, 'c'],
          ['Make hyphens non-breaking', 5, 'c'],
          ['Create list…', 5, 'b'],
        ],
      ],
      [
        'Spacing adjustments',
        5,
        [
          ['Between words', 5, 'c'],
          ['Between letters', 5, 'c'],
        ],
      ],
    ],
  ],
  [
    'Body',
    4,
    [
      [
        'Beginning and ending material',
        4,
        [
          ['Book introductions', 4, 'c'],
          ['Introductory outlines', 4, 'c'],
          ['Filter glossary to only include entries used in the text', 4, 'c'],
          ['Start 1st chapter on a new page', 4, 'c'],
          ['Start all other chapters on a new page', 4, 'c'],
          ['Right-align \\ior with tabbed leaders', 5, 'c'],
        ],
      ],
      [
        'Include Scripture text',
        4,
        [
          ['Chapter numbers', 4, 'c'],
          ['Verse numbers', 4, 'c'],
          ['Headings', 4, 'c'],
          ['Justify paragraphs', 4, 'c'],
          ['Prevent orphan words', 4, 'c'],
          ['Hide empty verses', 4, 'c'],
          ["Show '...'", 4, 'c'],
          ['Marginal verses', 4, 'c'],
          ['Position on page', 4, 'f'],
          ['Col width (pts)', 4, 'f'],
          ['Hide first verse number', 5, 'c'],
          ['Keep repeated words together', 5, 'c'],
          ['Indent first paragraph', 5, 'c'],
          ['Hanging poetry verse numbers', 5, 'c'],
          ['Prevent verse widow words', 5, 'c'],
          ['Headings in margin', 5, 'c'],
          ['Parallel passage refs', 5, 'c'],
        ],
      ],
      [
        'Other features',
        4,
        [
          ['Show chapter numbers in', 4, 'f'],
          ['Glossary word appearance', 4, 'f'],
          ['Single chapter books', 4, 'c'],
          ['Non-Scripture books', 4, 'c'],
          ['Use special features for these books', 6, 'c'],
          ['Chapter label', 6, 'f'],
          ['Use one/two column layout for these books', 6, 'c'],
          ['Optimize layout for poetry books', 6, 'c'],
        ],
      ],
    ],
  ],
  [
    'Notes+refs',
    4,
    [
      [
        'Footnotes',
        4,
        [
          ['Include footnotes', 4, 'c', 'footnotes'],
          ['Placement of footnotes', 4, 'f'],
          ['Start each footnote on a new line', 4, 'c'],
          ['Show callers in the text', 5, 'c'],
          ['Show callers in notes area', 5, 'c'],
          ['Reset callers on page', 5, 'c'],
          ['Override hidden/automatic footnote caller settings', 5, 'c'],
          ['Only show verse numbers from \\fr', 5, 'c'],
        ],
      ],
      [
        'Cross-references',
        4,
        [
          ['Include cross-references (from project text)', 4, 'c', 'crossReferences'],
          ['Placement of cross-references', 4, 'f'],
          ['Start each cross-reference on a new line', 4, 'c'],
          ['Show callers in the text', 5, 'c'],
          ['Below footnotes', 5, 'r'],
          ['Blend with footnotes', 5, 'r'],
          ['Column cross-references', 5, 'r'],
          ['Sidebars (\\esb ... \\esbe)', 5, 'c'],
          ['Use external list of cross-references', 6, 'c'],
          ['Show extended cross-references', 6, 'c'],
        ],
      ],
      [
        'Rule and space settings',
        5,
        [
          ['Show footnote rule', 5, 'c'],
          ['Space separating text from notes', 5, 'f'],
          ['Show cross-reference rule', 5, 'c'],
          ['Space separating text from xRefs', 5, 'f'],
        ],
      ],
      [
        'Miscellaneous footnote settings',
        6,
        [
          ["Add a colon ':' after \\fq and \\xq", 6, 'c'],
          ['Keep book names and refs together', 6, 'c'],
          ['Show all glossary entries as footnotes', 6, 'c'],
          ['Horizontal space separating notes', 6, 'f'],
          ['Vertical space between footnotes and xRefs (pt)', 6, 'f'],
        ],
      ],
      [
        'Source for references',
        6,
        [
          ['External refs', 6, 'f'],
          ['Standard', 6, 'r'],
          ['TSK', 6, 'r'],
          ['BibWrx', 6, 'r'],
          ['UBS', 6, 'r'],
          ['Custom', 6, 'r'],
        ],
      ],
      [
        "Strong's references",
        6,
        [
          ['Show numbers in the text', 6, 'c'],
          ['Show numbers in cross-references', 6, 'c'],
          ['Show all occurrences', 6, 'c'],
        ],
      ],
      [
        'Column cross-references',
        6,
        [
          ['Column width (pts)', 6, 'f'],
          ['Gutter width (pts)', 6, 'f'],
          ['Side of page', 6, 'f'],
          ['Vertical rule(s) between columns', 6, 'c'],
          ['Fill upward from bottom of column', 6, 'c'],
          ['Side align notes', 6, 'c'],
        ],
      ],
      [
        'Extended footnotes (\\ef)',
        6,
        [
          ['Gutter width (mm)', 6, 'f'],
          ['Unbalanced lines (max)', 6, 'f'],
          ['Vertical space between notes', 6, 'f'],
          ['Vertical rule in gutter', 6, 'c'],
          ['Show note callers', 6, 'c'],
        ],
      ],
    ],
  ],
  [
    'Header+footer',
    4,
    [
      [
        'Header',
        4,
        [
          ['Chapter', 5, 'c'],
          ['Verse', 5, 'c'],
          ['Book', 5, 'c'],
          ['Colon (ch:vs)', 5, 'r'],
          ['Period (ch.vs)', 5, 'r'],
          ['Chapter-verse separator', 5, 'f'],
        ],
      ],
      ['Footer', 4, [['Center footer', 4, 'f']]],
      [
        'Other',
        5,
        [
          ['Starting page number (for Scripture books)', 5, 'f'],
          ['Print page number at bottom of intro page(s)', 5, 'c'],
          ['Print name of saved config on intro page(s)', 5, 'c'],
        ],
      ],
    ],
  ],
  [
    'Pictures',
    4,
    [
      [
        'Include pictures (illustrations)',
        4,
        [
          ['Remove image borders', 4, 'c'],
          ['Use other location', 4, 'c'],
          ['Picture folder…', 4, 'b'],
          ['High resolution (larger file)', 5, 'r'],
          ['Low resolution (smaller file)', 5, 'r'],
          ['Use place-holders (smallest PDF file)', 5, 'c'],
          ['Omit pictures only meant for web or app', 5, 'c'],
          ['Omit captions', 5, 'c'],
          ['Omit references (ch:vs)', 5, 'c'],
          ['Omit missing pictures', 5, 'c'],
          ['Exclude subfolders', 5, 'c'],
          ['Image types', 5, 'f'],
        ],
      ],
      [
        'Picture list',
        5,
        [
          ['Show active books', 5, 'c'],
          ['Anchor ref', 5, 'f'],
          ['Caption', 5, 'f'],
          ['Filename', 5, 'f'],
          ['Horizontal position', 5, 'f'],
          ['Picture scale', 5, 'f'],
          ['Add', 5, 'b'],
          ['Generate…', 5, 'b'],
          ['Show catalogue…', 5, 'b'],
        ],
      ],
      ['Questions to consider', 5, [['Approved to be used in', 5, 'c']]],
    ],
  ],
  [
    'Peripherals',
    4,
    [
      [
        'Front and back matter',
        4,
        [
          ['Table of contents title', 4, 'c'],
          ['Local front matter', 4, 'c'],
          ['Use peripheral introductory sections', 5, 'c'],
          ['Force page break at each periph', 5, 'c'],
          ['Suppress blank page before Scripture text', 5, 'c'],
          ['Include maps', 5, 'c'],
          ['Front matter PDF(s)', 5, 'c'],
          ['Back matter PDF(s)', 5, 'c'],
          ['Leaders', 5, 'f'],
        ],
      ],
      ['Cover', 5, [['Create cover page', 5, 'c']]],
      ['Colophon at end of publication', 5, [['Force page break before colophon', 5, 'c']]],
    ],
  ],
  [
    'Finishing',
    4,
    [
      [
        'Booklet pagination',
        4,
        [
          ['Pages per spread', 4, 'f'],
          ['Physical paper size', 4, 'f'],
          ['Scale to fit', 5, 'c'],
          ['Sheets per signature', 6, 'f'],
          ['Fold cut margin (mm)', 6, 'f'],
          ['Fold first', 6, 'c'],
          ['Create cover as a separate PDF', 6, 'c'],
        ],
      ],
      [
        'Compare PDFs',
        4,
        [
          ['Compare with a previous PDF', 4, 'f'],
          ['Only show pages with differences', 4, 'c'],
          ['Select…', 4, 'b'],
          ['Show max diff pages', 5, 'f'],
        ],
      ],
      [
        'PDF details',
        5,
        [
          ['Crop marks', 5, 'c'],
          ['Include config settings within PDF', 5, 'c'],
          ['Apply watermark PDF', 5, 'c'],
          ['Archive (PDF/A-4)', 6, 'c'],
          ['Extract color inserts', 6, 'c'],
        ],
      ],
    ],
  ],
  [
    'Diglot',
    5,
    [
      [
        'Diglot (or polyglot)',
        5,
        [
          ['Use default header settings for diglot', 5, 'c'],
          ['Adjust center header based on column widths', 5, 'c'],
          ['Merging mode', 5, 'f'],
          ['Use serial layout for these books', 5, 'f'],
        ],
      ],
      [
        'Separate notes in two columns',
        5,
        [
          ['Vertical rule in notes area', 5, 'c'],
          ['Join with rule above', 5, 'c'],
        ],
      ],
    ],
  ],
  [
    'Tabs+borders',
    5,
    [
      [
        'Thumb tabs',
        5,
        [
          ['Rotate tabs', 5, 'c'],
          ['Restart tabs at MAT', 5, 'c'],
          ['Only show on odd pages', 5, 'c'],
        ],
      ],
      [
        'Section headings',
        5,
        [
          ['Heading decoration shift', 5, 'f'],
          ['Heading decoration scale', 5, 'f'],
          ['Select…', 5, 'b'],
        ],
      ],
      [
        'Border',
        5,
        [
          ['Full page', 5, 'c'],
          ['Page border', 5, 'r'],
          ['Dynamic border', 5, 'r'],
          ['Select…', 5, 'b'],
        ],
      ],
      [
        'Verse number decorator',
        5,
        [
          ['End of ayah', 5, 'r'],
          ['Verse border graphic', 5, 'r'],
          ['Move ayah', 5, 'c'],
        ],
      ],
    ],
  ],
  [
    'Styles',
    5,
    [
      [
        'Character settings',
        5,
        [
          ['Font', 5, 'f'],
          ['Font size factor', 5, 'f'],
          ['Bold', 5, 'c'],
          ['Italic', 5, 'c'],
          ['Superscript', 5, 'c'],
          ['SmallCaps', 5, 'c'],
          ['Underline', 5, 'c'],
          ['Raise', 5, 'f'],
        ],
      ],
      [
        'Paragraph settings',
        5,
        [
          ['Alignment', 5, 'f'],
          ['First line indent factor', 5, 'f'],
          ['Left indent factor', 5, 'f'],
          ['Line spacing factor', 5, 'f'],
          ['Space before factor', 5, 'f'],
          ['Space after factor', 5, 'f'],
          ['Use absolute spacing (in pts)', 5, 'c'],
        ],
      ],
      [
        'Note settings',
        5,
        [
          ['Caller style', 5, 'f'],
          ['Caller raise', 5, 'f'],
        ],
      ],
    ],
  ],
  [
    'Advanced',
    5,
    [
      [
        'Text processing and stylesheets',
        5,
        [
          ['Apply customized settings (ptxprint-mods.tex)', 5, 'c'],
          ['Apply modifications to USFM text (changes.txt)', 5, 'c'],
          ['Apply stylesheet overrides (ptxprint-mods.sty)', 6, 'c'],
          ['Apply customized styles (custom.sty)', 6, 'c'],
          ['Apply initial settings (ptxprint-premods.tex)', 6, 'c'],
        ],
      ],
      [
        'General',
        5,
        [
          ['Sensitive project', 5, 'c'],
          ['Auto-correct USFM', 5, 'c'],
          ['Only use English links', 5, 'c'],
          ['Disable all internet use', 5, 'c'],
          ['Auto-tag Hebrew and Greek words', 5, 'c'],
          ['Interlinear and code', 6, 'c'],
          ['Ruby text above', 6, 'c'],
          ['Use interlinear punctuation', 6, 'c'],
          ['Plugins', 6, 'f'],
          ['Lock XeTeX layout level', 6, 'c'],
          ['Lock UI layout settings', 6, 'c'],
        ],
      ],
    ],
  ],
  [
    'View+edit',
    5,
    [
      [
        'View and edit files',
        5,
        [
          ['Book in focus', 5, 'f'],
          ['Autosave', 5, 'c'],
          ['Generate', 5, 'b'],
          ['View/edit…', 5, 'b'],
          ['Edit variables…', 5, 'b'],
        ],
      ],
    ],
  ],
  [
    'Publications',
    6,
    [
      [
        'Publications',
        6,
        [
          ['Add', 6, 'b'],
          ['Duplicate', 6, 'b'],
          ['Delete', 6, 'b'],
          ['Print selected', 6, 'b'],
        ],
      ],
    ],
  ],
  [
    'Help',
    2,
    [
      [
        'Links and help',
        2,
        [
          ['User manual', 2, 'b'],
          ['Reference documentation', 2, 'b'],
          ['Technical reference', 5, 'b'],
          ['Ornaments catalog', 5, 'b'],
          ['Current project path', 5, 'f'],
          ['Output PDF location', 5, 'f'],
        ],
      ],
    ],
  ],
];

const SELECT_OPTIONS: Record<string, readonly string[]> = {
  size: ['148mm, 210mm (A5)', '210mm, 297mm (A4)', '8.5in, 11in (Letter)'],
  font: ['Charis SIL', 'Gentium Plus', 'Andika', 'Noto Sans'],
};

const NUMBER_LABEL = /\((mm|pt|pts)\)|factor|number|^Base /i;

function settingType(kind: SettingKind, id: string, label: string): SettingType {
  if (kind === 'b') return 'button';
  if (kind === 'c') return 'checkbox';
  if (kind === 'r') return 'radio';
  if (SELECT_OPTIONS[id]) return 'select';
  return NUMBER_LABEL.test(label) ? 'number' : 'text';
}

function buildTabs(): PrintSettingTab[] {
  let count = 0;
  return RAW_TABS.map(([tab, tabLevel, groups]) => ({
    name: tab,
    level: tabLevel,
    groups: groups.map(([group, groupLevel, settings]) => ({
      name: group,
      level: groupLevel,
      settings: settings.map(([label, level, kind, ownId]) => {
        count += 1;
        const id = ownId ?? `setting${count}`;
        // `Math.max` of three view levels is one of them.
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        const shownAt = Math.max(level, groupLevel, tabLevel) as ViewLevel;
        return {
          id,
          tab,
          group,
          label,
          level: shownAt,
          type: settingType(kind, id, label),
          options: SELECT_OPTIONS[id],
        };
      }),
    })),
  }));
}

export const PRINT_SETTING_TABS: readonly PrintSettingTab[] = buildTabs();

/** Every setting that holds a value (buttons hold none), for search. */
export const PRINT_SETTINGS: readonly PrintSetting[] = PRINT_SETTING_TABS.flatMap((tab) =>
  tab.groups.flatMap((group) => group.settings.filter((setting) => setting.type !== 'button')),
);

/** Tabs whose settings change the sketch's PDF preview; the others are drawn only. */
export const PREVIEW_TABS: readonly string[] = ['Layout', 'Fonts+script', 'Notes+refs'];

export type SettingValue = string | number | boolean | undefined;
export type SettingValues = Readonly<Record<string, SettingValue>>;

export const DEFAULT_VALUES: SettingValues = {
  size: '148mm, 210mm (A5)',
  fontSize: 11,
  columns: true,
  rule: true,
  gutter: 4,
  side: 10,
  top: 12,
  spacing: 14,
  font: 'Charis SIL',
  hyphenate: false,
  footnotes: true,
  crossReferences: true,
};

export const INITIAL_CONFIGURATIONS: Readonly<Record<string, SettingValues>> = {
  Default: DEFAULT_VALUES,
  Booklet: { ...DEFAULT_VALUES, columns: false, side: 14 },
};

/** The project's Scripture reference settings: chapter:verse, a range with a hyphen. */
export const PROJECT_REFERENCE_FORMAT = {
  chapterVerseSeparator: ':',
  rangeSeparator: '-',
  examples: ['1-3', '2:1-12'],
} as const;

export type ChapterVerse = { chapter: number; verse: number };

export type ParsedRange =
  | { isValid: true; text: string; start: ChapterVerse; end: ChapterVerse }
  | { isValid: false; text: string };

const CHAPTER_COUNT = GENESIS_VERSE_COUNTS.length;

function versesIn(chapter: number): number {
  return GENESIS_VERSE_COUNTS[chapter - 1] ?? 0;
}

/**
 * Reads a range typed the way the project writes references ({@link PROJECT_REFERENCE_FORMAT}):
 * empty for the whole book, chapters (`1-3`), or verses (`2:1-12`, `1:5-2:3`).
 */
export function parseRange(typed: string): ParsedRange {
  const trimmed = typed.trim();
  if (!trimmed)
    return {
      isValid: true,
      text: 'the whole book',
      start: { chapter: 1, verse: 1 },
      end: { chapter: CHAPTER_COUNT, verse: versesIn(CHAPTER_COUNT) },
    };
  const [example1, example2] = PROJECT_REFERENCE_FORMAT.examples;
  const match = trimmed.match(/^(\d+)(?::(\d+))?(?:\s*-\s*(\d+)(?::(\d+))?)?$/);
  if (!match)
    return {
      isValid: false,
      text: `Can't read “${trimmed}”. ${PRINT_PROJECT_SHORT_NAME} writes references like ${example1} or ${example2}.`,
    };
  const [, chapterText, verseText, secondText, secondVerseText] = match;
  const startChapter = Number(chapterText);
  const startVerse = verseText ? Number(verseText) : 1;
  let end: ChapterVerse;
  if (secondText === undefined)
    end = verseText
      ? { chapter: startChapter, verse: startVerse }
      : { chapter: startChapter, verse: versesIn(startChapter) };
  else if (secondVerseText !== undefined)
    end = { chapter: Number(secondText), verse: Number(secondVerseText) };
  // `2:1-12`: the number after the hyphen is a verse in the same chapter.
  else if (verseText) end = { chapter: startChapter, verse: Number(secondText) };
  else end = { chapter: Number(secondText), verse: versesIn(Number(secondText)) };

  if (startChapter < 1 || startChapter > CHAPTER_COUNT || end.chapter > CHAPTER_COUNT)
    return { isValid: false, text: `This book has chapters 1 to ${CHAPTER_COUNT}.` };
  const badVerse = [{ chapter: startChapter, verse: startVerse }, end].find(
    ({ chapter, verse }) => verse < 1 || verse > versesIn(chapter),
  );
  if (badVerse)
    return {
      isValid: false,
      text: `Chapter ${badVerse.chapter} has verses 1 to ${versesIn(badVerse.chapter)}.`,
    };
  if (end.chapter < startChapter || (end.chapter === startChapter && end.verse < startVerse))
    return { isValid: false, text: 'The range ends before it starts.' };
  return {
    isValid: true,
    text: trimmed.replace(/\s/g, ''),
    start: { chapter: startChapter, verse: startVerse },
    end,
  };
}

/** "Genesis 1-3", or "Genesis, the whole book". */
export function describeRange(typed: string, parsed: ParsedRange): string {
  return typed.trim()
    ? `${COMBINED_BOOK_NAME} ${parsed.text}`
    : `${COMBINED_BOOK_NAME}, ${parsed.text}`;
}

/** Each verse of a range, in order. */
export function versesOfRange(start: ChapterVerse, end: ChapterVerse): ChapterVerse[] {
  const verses: ChapterVerse[] = [];
  for (let chapterNumber = start.chapter; chapterNumber <= end.chapter; chapterNumber += 1) {
    const first = chapterNumber === start.chapter ? start.verse : 1;
    const last = chapterNumber === end.chapter ? end.verse : versesIn(chapterNumber);
    for (let verse = first; verse <= last; verse += 1)
      verses.push({ chapter: chapterNumber, verse });
  }
  return verses;
}
