/**
 * Column 1 of the Exegetical research bet: the Source Language Tools, above Model text. The source
 * text of the editor's chapter (the Hebrew of Genesis 1 or Exodus 1, the Greek of John 1) beside an
 * English translation clause by clause, each word coloured and lined by its role in the clause
 * where the sample has an analysis (the side-by-side view), or word by word with a gloss under each
 * word (the inline view, chosen from View options). Clicking a word, in the source or in the
 * English, opens its entry in the Dictionary tab.
 */
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ToggleGroup,
  ToggleGroupItem,
} from 'platform-bible-react';
import { ChevronDown, EllipsisVertical, X } from 'lucide-react';
import { Fragment, type KeyboardEvent, type ReactNode, useMemo, useState } from 'react';
import {
  type Clause,
  clausesOf,
  ROLE_CSS,
  type RoleKey,
  ROLES,
  ROLES_IN_USE,
  rolesOf,
} from './exegetical-clauses.data';
import {
  chapterVerseRef,
  isSameChapter,
  LEXICON,
  scriptOf,
  type SourceChapter,
  sourceChapter,
} from './exegetical-chapters';
import {
  type HebrewWord,
  type SourceVerse,
  splitByPhrases,
  type TextRun,
} from './exegetical-hebrew.data';
import { selectWord, useExegeticalState, useFollowEditorVerse } from './exegetical-store';
import { useCombinedEditor } from '../combined-editor.context';
import { ITEM_SELECTION_CLASS_NAME, TOGGLE_SELECTION_CLASS_NAME } from '../combined-selection';

const STRINGS = {
  show: 'Show',
  source: 'Source',
  sourceLabel: 'Greek, Hebrew or Aramaic only',
  both: 'Both',
  bothLabel: 'Greek, Hebrew or Aramaic and the Enhanced Resource',
  englishLabel: (label: string) => `${label} only`,
  chooseTexts: 'Choose texts',
  sourceTextHeading: 'Greek, Hebrew or Aramaic text',
  macula: (chapter: SourceChapter) =>
    chapter.language === 'grc' ? 'MACULA Greek (SBLGNT)' : 'MACULA Hebrew',
  enhancedResourceHeading: 'Enhanced Resource',
  englishResource: ({ english }: SourceChapter) => `${english.label} - ${english.name}`,
  esv: 'ESV16UK+ - English Standard Version',
  moreResources: 'More resources…',
  notInSketch: (label: string) => `Not available in this sketch: only the ${label} has sample data`,
  viewOptions: 'View options',
  colourByRole: 'Colour words by role',
  showLegend: 'Show legend',
  needsSideBySide: 'Only available in the Side by side layout',
  needsColourByRole: 'Turn on Colour words by role first',
  layout: 'Source language layout',
  sideBySide: 'Side by side',
  inline: 'Inline',
  copyright: 'Copyright information',
  copyrightLines: [
    'MACULA Hebrew: the Westminster Leningrad Codex with linguistic annotations, Clear Bible, CC BY 4.0.',
    'Berean Standard Bible: public domain.',
    'MACULA Greek: the SBL Greek New Testament with linguistic annotations, Clear Bible, CC BY 4.0.',
    'SBL Greek New Testament: © Society of Biblical Literature and Logos Bible Software.',
    'King James Version: public domain.',
    'Semantic Dictionary of Biblical Hebrew, edited by Reinier de Blois, with the assistance of Enio R. Mueller, ©2000-2025 United Bible Societies.',
  ],
  roles: 'Roles',
  hideLegend: 'Hide legend',
  hideLegendTitle: 'Hide legend (show it again from ⋮ View options)',
  sampleNote: (chapter: SourceChapter) =>
    `Sample data: ${chapter.bookName} ${chapter.chapter}:${chapter.coverage}`,
  copyrightNote: 'Sample data: Genesis 1, Exodus 1, 1 Chronicles 29 and John 1',
  noSourceText: (reference: string) =>
    `No source text for ${reference} in this sketch. Genesis 1, Exodus 1, 1 Chronicles 29 and John 1 have sample data.`,
  versesSkipped: '…',
  noEntry: 'no dictionary entry',
  wordTitle: (word: HebrewWord) => {
    const entry = word.lemmaId ? LEXICON[word.lemmaId] : undefined;
    if (!entry) return `${word.text} — ${word.gloss} (${STRINGS.noEntry})`;
    return `${entry.lemma} ${entry.transliteration} — ${entry.senses[word.sense - 1]?.gloss ?? word.gloss}`;
  },
  status: (word: HebrewWord, role: RoleKey | undefined) => {
    const entry = word.lemmaId ? LEXICON[word.lemmaId] : undefined;
    return [entry?.lemma ?? word.text, word.gloss, role ? ROLES[role].label : undefined]
      .filter(Boolean)
      .join(' · ');
  },
};

/** Which texts the panel shows: the source text, the Enhanced Resource, or both. */
export type Shown = 'source' | 'both' | 'english';

const SELECTED_WORD_CLASS = 'tw:bg-accent tw:text-accent-foreground tw:ring-1 tw:ring-ring';

/**
 * Opens a word's entry in the Dictionary, bringing its tab forward, and moves the editor to the
 * word's verse. The entry opens even when the move is refused (an unsent comment holds the editor
 * where it is).
 */
function useOpenWord() {
  const { goTo, activateTab, location: editorLocation } = useCombinedEditor();
  // The panel shows the editor's chapter, so its words are in that chapter.
  const { book, chapter } = editorLocation;
  return ({ verse, index }: { verse: number; index: number }) => {
    selectWord({ book, chapter, verse, index });
    // The Dictionary tab's id, spelled out: importing it from the bet would be a circular import.
    activateTab('combined-exegetical-dictionary-tab');
    goTo({ book, chapter, verse });
  };
}

/** The source text of the editor's chapter; undefined for a chapter with no sample data. */
function useShownChapter(): SourceChapter | undefined {
  const { location } = useCombinedEditor();
  return sourceChapter(location);
}

function HebrewLine({
  verse,
  selectedIndex,
  script,
}: {
  verse: SourceVerse;
  selectedIndex: number | undefined;
  script: { lang: string; dir: 'rtl' | 'ltr' };
}) {
  const openWord = useOpenWord();
  return (
    <div dir={script.dir} lang={script.lang} className="tw:flex tw:flex-wrap tw:gap-x-1 tw:gap-y-2">
      {verse.words.map((word, index) => (
        <button
          // Words are fixed sample data; a verse can use the same word twice.
          // eslint-disable-next-line react/no-array-index-key
          key={index}
          type="button"
          title={STRINGS.wordTitle(word)}
          aria-pressed={selectedIndex === index}
          onClick={() => openWord({ verse: verse.verse, index })}
          className={`tw:flex tw:flex-col tw:items-center tw:rounded-md tw:px-1 tw:py-0.5 tw:hover:bg-muted ${
            selectedIndex === index ? SELECTED_WORD_CLASS : ''
          }`}
        >
          <span
            className={`tw:font-serif tw:text-xl tw:leading-8 ${word.lemmaId ? '' : 'tw:text-muted-foreground'}`}
          >
            {word.text}
          </span>
          <span dir="ltr" className="tw:text-[0.7rem] tw:leading-4 tw:text-muted-foreground">
            {word.gloss}
          </span>
        </button>
      ))}
    </div>
  );
}

/** The verse in English; each word translated from the Hebrew is clickable. */
function EnglishLine({
  verse,
  selectedIndex,
}: {
  verse: SourceVerse;
  selectedIndex: number | undefined;
}) {
  const openWord = useOpenWord();
  const runs = splitByPhrases(
    verse.english,
    verse.words.flatMap((word, index) =>
      word.english ? [{ phrase: word.english, id: index }] : [],
    ),
  );
  return (
    <p className="tw:font-serif tw:text-sm tw:leading-6">
      {runs.map((run) =>
        run.id === undefined ? (
          <Fragment key={run.start}>{run.text}</Fragment>
        ) : (
          <button
            key={run.start}
            type="button"
            title={STRINGS.wordTitle(verse.words[run.id])}
            onClick={() => run.id !== undefined && openWord({ verse: verse.verse, index: run.id })}
            className={`tw:rounded-sm tw:underline tw:decoration-muted-foreground/60 tw:decoration-dotted tw:underline-offset-4 tw:hover:bg-muted ${
              selectedIndex === run.id ? SELECTED_WORD_CLASS : ''
            }`}
          >
            {run.text}
          </button>
        ),
      )}
    </p>
  );
}

export type Layout = 'sideBySide' | 'inline';

/** A word's key while hovered: its source word and English counterpart share it. */
const hoverKey = (verse: number, index: number) => `${verse}-${index}`;

/** The runs of a verse's English that fall in one clause's characters. */
function clauseRuns(runs: readonly TextRun<number>[], from: number, to: number): TextRun<number>[] {
  return runs.flatMap((run) => {
    const start = Math.max(run.start, from);
    const end = Math.min(run.start + run.text.length, to);
    if (end <= start) return [];
    return [{ ...run, start, text: run.text.slice(start - run.start, end - run.start) }];
  });
}

type WordProps = {
  verse: number;
  index: number;
  role: RoleKey | undefined;
  isHot: boolean;
  isPicked: boolean;
  onHover: (key: string | undefined) => void;
  children: string;
};

/** A clickable word, in the source or the English, that opens its entry. */
function Word({ verse, index, role, isHot, isPicked, onHover, children }: WordProps) {
  const openWord = useOpenWord();
  const open = () => openWord({ verse, index });
  return (
    <span
      role="button"
      tabIndex={0}
      className={`slt-word ${isPicked ? ITEM_SELECTION_CLASS_NAME : ''}`}
      data-role={role}
      data-hot={isHot || undefined}
      data-picked={isPicked || undefined}
      onClick={open}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        open();
      }}
      onMouseEnter={() => onHover(hoverKey(verse, index))}
      onMouseLeave={() => onHover(undefined)}
      onFocus={() => onHover(hoverKey(verse, index))}
      onBlur={() => onHover(undefined)}
    >
      {children}
    </span>
  );
}

type SideBySideVerseProps = {
  chapter: SourceChapter;
  verse: SourceVerse;
  shown: Shown;
  hot: string | undefined;
  pickedIndex: number | undefined;
  onHover: (key: string | undefined) => void;
};

/** One verse, one grid row per clause: the Hebrew, the reference, then the English. */
function SideBySideVerse({
  chapter,
  verse,
  shown,
  hot,
  pickedIndex,
  onHover,
}: SideBySideVerseProps) {
  const script = scriptOf(chapter.language);
  const roles = rolesOf(verse);
  const englishRuns = splitByPhrases(
    verse.english,
    verse.words.flatMap((word, index) =>
      word.english ? [{ phrase: word.english, id: index }] : [],
    ),
  );
  const showSource = shown !== 'english';
  const showEnglish = shown !== 'source';
  const wordProps = (index: number) => ({
    verse: verse.verse,
    index,
    role: roles[index],
    isHot: hot === hoverKey(verse.verse, index),
    isPicked: pickedIndex === index,
    onHover,
  });

  let firstWord = 0;
  let firstChar = 0;
  const rows = clausesOf(verse).map((clause: Clause, clauseIndex) => {
    const wordIndexes = Array.from({ length: clause.wordCount }, (_, offset) => firstWord + offset);
    const runs = clauseRuns(englishRuns, firstChar, firstChar + clause.english.length);
    firstWord += clause.wordCount;
    firstChar += clause.english.length + 1;
    const indent = { paddingInlineStart: `${1.25 * (clause.indent ?? 0)}rem` };
    return (
      <div
        key={wordIndexes[0] ?? clauseIndex}
        className={`tw:grid tw:items-baseline tw:gap-2 tw:py-0.5 tw:font-serif tw:leading-7 ${
          showSource ? 'tw:grid-cols-[1fr_2.6rem_1fr]' : 'tw:grid-cols-[2.6rem_1fr]'
        }`}
        style={showEnglish ? undefined : { gridTemplateColumns: '1fr 2.6rem' }}
      >
        {showSource && (
          <div
            dir={script.dir}
            lang={script.lang}
            className="tw:text-end tw:text-lg"
            style={indent}
          >
            {wordIndexes.map((index) => {
              const { text } = verse.words[index];
              return (
                <Fragment key={index}>
                  <Word {...wordProps(index)}>{text}</Word>
                  {text.endsWith('־') ? '' : ' '}
                </Fragment>
              );
            })}
          </div>
        )}
        <div className="tw:text-center tw:font-sans tw:text-xs tw:text-muted-foreground">
          {clauseIndex === 0 ? `${chapter.chapter}:${verse.verse}` : ''}
        </div>
        {showEnglish && (
          <div style={indent}>
            {runs.map((run) =>
              run.id === undefined ? (
                <span key={run.start}>{run.text}</span>
              ) : (
                <Word key={run.start} {...wordProps(run.id)}>
                  {run.text}
                </Word>
              ),
            )}
          </div>
        )}
      </div>
    );
  });

  return (
    <div className="tw:border-t tw:py-1.5 tw:first:border-t-0" data-verse={verse.verse}>
      {rows}
    </div>
  );
}

function SideBySide({
  chapter,
  shown,
  isColouredByRole,
  pickedWord,
  hot,
  onHover,
}: {
  chapter: SourceChapter;
  shown: Shown;
  isColouredByRole: boolean;
  pickedWord: { verse: number; index: number } | undefined;
  hot: string | undefined;
  onHover: (key: string | undefined) => void;
}) {
  return (
    <div
      className={`tw:min-h-0 tw:flex-1 tw:overflow-auto tw:px-3 tw:py-2 ${isColouredByRole ? 'slt-roles' : ''}`}
    >
      <p className="tw:mb-1 tw:text-xs tw:text-muted-foreground">{STRINGS.sampleNote(chapter)}</p>
      <h3 className="tw:mb-2 tw:text-center tw:font-serif tw:text-lg tw:font-semibold">
        {chapter.bookName} {chapter.chapter}
      </h3>
      {chapter.verses.map((verse, position) => {
        const isAfterGap = position > 0 && chapter.verses[position - 1].verse !== verse.verse - 1;
        return (
          <Fragment key={verse.verse}>
            {isAfterGap && (
              <p className="tw:text-center tw:text-muted-foreground">{STRINGS.versesSkipped}</p>
            )}
            <SideBySideVerse
              chapter={chapter}
              verse={verse}
              shown={shown}
              hot={hot}
              pickedIndex={pickedWord?.verse === verse.verse ? pickedWord.index : undefined}
              onHover={onHover}
            />
          </Fragment>
        );
      })}
    </div>
  );
}

function Legend({ onHide }: { onHide: () => void }) {
  return (
    <div
      className="slt-roles tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-0.5 tw:border-b tw:px-3 tw:py-1 tw:text-xs"
      aria-label={STRINGS.roles}
    >
      {ROLES_IN_USE.map((key) => (
        <span key={key} data-role={key}>
          {ROLES[key].label}
        </span>
      ))}
      <Button
        variant="ghost"
        size="icon"
        className="tw:ms-auto"
        style={{ width: '1.25rem', height: '1.25rem', minWidth: '1.25rem' }}
        aria-label={STRINGS.hideLegend}
        title={STRINGS.hideLegendTitle}
        onClick={onHide}
      >
        <X style={{ width: '0.875rem', height: '0.875rem' }} />
      </Button>
    </div>
  );
}

/** The inline view: each verse's Hebrew word by word with glosses, then its English. */
function Inline({
  chapter,
  shown,
  pickedWord,
}: {
  chapter: SourceChapter;
  shown: Shown;
  pickedWord: { verse: number; index: number } | undefined;
}) {
  return (
    <div className="tw:min-h-0 tw:flex-1 tw:space-y-4 tw:overflow-y-auto tw:px-3 tw:py-3">
      <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.sampleNote(chapter)}</p>
      {chapter.verses.map((verse, position) => {
        const selectedIndex = pickedWord?.verse === verse.verse ? pickedWord.index : undefined;
        const isAfterGap = position > 0 && chapter.verses[position - 1].verse !== verse.verse - 1;
        return (
          <Fragment key={verse.verse}>
            {isAfterGap && (
              <p className="tw:text-center tw:text-muted-foreground">{STRINGS.versesSkipped}</p>
            )}
            <section className="tw:space-y-1.5">
              <h4 className="tw:text-xs tw:font-medium tw:text-muted-foreground">
                {chapterVerseRef(chapter, verse.verse)}
              </h4>
              {shown !== 'english' && (
                <HebrewLine
                  verse={verse}
                  selectedIndex={selectedIndex}
                  script={scriptOf(chapter.language)}
                />
              )}
              {shown !== 'source' && <EnglishLine verse={verse} selectedIndex={selectedIndex} />}
            </section>
          </Fragment>
        );
      })}
    </div>
  );
}

function HoverStatus({ chapter, hot }: { chapter: SourceChapter; hot: string | undefined }) {
  const [verseNumber, index] = hot?.split('-').map(Number) ?? [];
  const verse = chapter.verses.find((candidate) => candidate.verse === verseNumber);
  const word = verse?.words[index];
  return (
    <div
      className="tw:h-7 tw:shrink-0 tw:truncate tw:border-t tw:px-3 tw:py-1 tw:text-xs tw:text-muted-foreground"
      role="status"
    >
      {verse && word ? STRINGS.status(word, rolesOf(verse)[index]) : ''}
    </div>
  );
}

export function CopyrightDialog({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{STRINGS.copyright}</DialogTitle>
          <DialogDescription>{STRINGS.copyrightNote}</DialogDescription>
        </DialogHeader>
        <ul className="tw:list-disc tw:space-y-2 tw:ps-5 tw:text-sm">
          {STRINGS.copyrightLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Keeps keys pressed in a toggle group inside a dropdown menu from reaching the menu, whose
 * typeahead and arrow keys would otherwise move focus away from the group. Escape and Tab still
 * reach it, so they close the menu as usual.
 */
function keepKeysInGroup(event: KeyboardEvent) {
  if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation();
}

/** How the source text shows: its layout, role colours and legend; kept by the column. */
export type SourceViewOptions = {
  layout: Layout;
  setLayout: (layout: Layout) => void;
  isColouredByRole: boolean;
  setIsColouredByRole: (isColoured: boolean) => void;
  isLegendShown: boolean;
  setIsLegendShown: (isShown: boolean) => void;
};

export function useSourceViewOptions(): SourceViewOptions {
  const [layout, setLayout] = useState<Layout>('sideBySide');
  const [isColouredByRole, setIsColouredByRole] = useState(true);
  const [isLegendShown, setIsLegendShown] = useState(true);
  return useMemo(
    () => ({
      layout,
      setLayout,
      isColouredByRole,
      setIsColouredByRole,
      isLegendShown,
      setIsLegendShown,
    }),
    [layout, isColouredByRole, isLegendShown],
  );
}

/**
 * The ⋮ menu entries for the source text: its layout, then role colours and the legend. With
 * `isLayoutFixed`, the column keeps the side-by-side layout, so the layout entry is left out.
 */
export function SourceViewItems({
  options,
  isLayoutFixed = false,
}: {
  options: SourceViewOptions;
  isLayoutFixed?: boolean;
}) {
  const isSideBySide = options.layout === 'sideBySide';
  let legendDisabledReason: string | undefined;
  if (!isSideBySide) legendDisabledReason = STRINGS.needsSideBySide;
  else if (!options.isColouredByRole) legendDisabledReason = STRINGS.needsColourByRole;
  return (
    <>
      {!isLayoutFixed && (
        <>
          <DropdownMenuLabel>{STRINGS.layout}</DropdownMenuLabel>
          {/* A control, not a menu item: choosing a layout leaves the menu open. */}
          <div className="tw:px-2 tw:py-1">
            <ToggleGroup
              onKeyDown={keepKeysInGroup}
              type="single"
              size="sm"
              variant="outline"
              aria-label={STRINGS.layout}
              className="tw:w-full"
              value={options.layout}
              onValueChange={(value) => {
                if (value === 'sideBySide' || value === 'inline') options.setLayout(value);
              }}
            >
              <ToggleGroupItem
                value="sideBySide"
                className={`tw:flex-1 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
              >
                {STRINGS.sideBySide}
              </ToggleGroupItem>
              <ToggleGroupItem
                value="inline"
                className={`tw:flex-1 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
              >
                {STRINGS.inline}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
          <DropdownMenuSeparator />
        </>
      )}
      {/* Each span carries its item's reason while the item is disabled. */}
      <span className="tw:block" title={isSideBySide ? undefined : STRINGS.needsSideBySide}>
        <DropdownMenuCheckboxItem
          checked={options.isColouredByRole}
          disabled={!isSideBySide}
          onCheckedChange={(checked) => options.setIsColouredByRole(checked === true)}
        >
          {STRINGS.colourByRole}
        </DropdownMenuCheckboxItem>
      </span>
      <span className="tw:block" title={legendDisabledReason}>
        <DropdownMenuCheckboxItem
          checked={options.isLegendShown}
          disabled={legendDisabledReason !== undefined}
          onCheckedChange={(checked) => options.setIsLegendShown(checked === true)}
        >
          {STRINGS.showLegend}
        </DropdownMenuCheckboxItem>
      </span>
    </>
  );
}

/** The ⋮ menu's last entry, after its separator; it opens {@link CopyrightDialog}. */
export function CopyrightItem({ onOpen }: { onOpen: () => void }) {
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={onOpen}>{STRINGS.copyright}</DropdownMenuItem>
    </>
  );
}

type ExegeticalSourceTextPanelProps = {
  options: SourceViewOptions;
  /**
   * The panel's own ⋮ View options: the column's entries around the source text's, then Copyright
   * information. Undefined when the column carries the menu itself (as tabs).
   */
  menu?: {
    topItems: ReactNode;
    bottomItems: ReactNode;
    onCopyright: () => void;
    /** Kept by the column, so the menu stays open when a layout switch moves it here. */
    menuOpen: { open: boolean; onOpenChange: (open: boolean) => void };
  };
  /** Which texts show, when the column decides; the panel keeps its own choice otherwise. */
  shown?: Shown;
  /** With `shown`: the panel's Show buttons ask the column to change it. */
  onShownChange?: (shown: Shown) => void;
  /**
   * When the column's own set-up picks the source text and the Enhanced Resource: the Show choices
   * it allows (the buttons hide when it allows one), and whether it keeps the side-by-side layout.
   * The panel's Choose texts menu is left out, as the column picks the texts.
   */
  columnTexts?: { showChoices: readonly Shown[]; isLayoutFixed: boolean };
};

export function ExegeticalSourceTextPanel({
  options,
  menu,
  shown: columnShown,
  onShownChange,
  columnTexts,
}: ExegeticalSourceTextPanelProps) {
  const [ownShown, setOwnShown] = useState<Shown>('both');
  const shown = columnShown ?? ownShown;
  const setShown = onShownChange ?? setOwnShown;
  const [hot, setHot] = useState<string | undefined>(undefined);
  const { selectedWord } = useExegeticalState();
  useFollowEditorVerse();
  const { location } = useCombinedEditor();
  const chapter = useShownChapter();
  // GEN 1 shows when the editor is in a chapter with no sample data, for the header's labels.
  const labels = chapter ?? sourceChapter({ book: 'GEN', chapter: 1 });
  const englishLabel = labels?.english.label ?? '';
  const pickedWord = isSameChapter(selectedWord, chapter) ? selectedWord : undefined;
  const { isColouredByRole, isLegendShown, setIsLegendShown } = options;
  const isSideBySide = columnTexts?.isLayoutFixed || options.layout === 'sideBySide';
  const isShowChoiceDisabled = (choice: Shown) => !columnTexts?.showChoices.includes(choice);
  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      <style>{ROLE_CSS}</style>
      <div className="tw:flex tw:h-[42px] tw:shrink-0 tw:items-center tw:gap-1 tw:border-b tw:px-2">
        {(!columnTexts || columnTexts.showChoices.length > 1) && (
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            aria-label={STRINGS.show}
            value={shown}
            onValueChange={(value) => {
              if (value === 'source' || value === 'both' || value === 'english') setShown(value);
            }}
          >
            <ToggleGroupItem
              className={`tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
              value="source"
              disabled={isShowChoiceDisabled('source')}
              aria-label={STRINGS.sourceLabel}
            >
              {STRINGS.source}
            </ToggleGroupItem>
            <ToggleGroupItem
              className={`tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
              value="both"
              disabled={isShowChoiceDisabled('both')}
              aria-label={STRINGS.bothLabel}
            >
              {STRINGS.both}
            </ToggleGroupItem>
            <ToggleGroupItem
              className={`tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
              value="english"
              disabled={isShowChoiceDisabled('english')}
              aria-label={STRINGS.englishLabel(englishLabel)}
            >
              {englishLabel}
            </ToggleGroupItem>
          </ToggleGroup>
        )}
        {!columnTexts && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="tw:size-7"
                aria-label={STRINGS.chooseTexts}
                title={STRINGS.chooseTexts}
              >
                <ChevronDown className="tw:size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>{STRINGS.sourceTextHeading}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value="macula">
                <DropdownMenuRadioItem value="macula">
                  {labels ? STRINGS.macula(labels) : ''}
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{STRINGS.enhancedResourceHeading}</DropdownMenuLabel>
              {/* Only one English resource has sample data, so the other cannot be picked. */}
              <DropdownMenuRadioGroup value="english">
                <DropdownMenuRadioItem value="english">
                  {labels ? STRINGS.englishResource(labels) : ''}
                </DropdownMenuRadioItem>
                <span className="tw:block" title={STRINGS.notInSketch(englishLabel)}>
                  <DropdownMenuRadioItem value="esv" disabled>
                    {STRINGS.esv}
                  </DropdownMenuRadioItem>
                </span>
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <span className="tw:block" title={STRINGS.notInSketch(englishLabel)}>
                <DropdownMenuItem disabled>{STRINGS.moreResources}</DropdownMenuItem>
              </span>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {menu && (
          <DropdownMenu open={menu.menuOpen.open} onOpenChange={menu.menuOpen.onOpenChange}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="tw:ms-auto tw:size-8"
                aria-label={STRINGS.viewOptions}
                title={STRINGS.viewOptions}
              >
                <EllipsisVertical className="tw:size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {menu.topItems}
              <SourceViewItems options={options} isLayoutFixed={columnTexts?.isLayoutFixed} />
              {menu.bottomItems}
              <CopyrightItem onOpen={menu.onCopyright} />
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {isSideBySide && isColouredByRole && isLegendShown && (
        <Legend onHide={() => setIsLegendShown(false)} />
      )}
      {!chapter && (
        <p className="tw:px-3 tw:py-8 tw:text-center tw:text-sm tw:text-muted-foreground">
          {STRINGS.noSourceText(`${location.book} ${location.chapter}`)}
        </p>
      )}
      {chapter && isSideBySide && (
        <>
          <SideBySide
            chapter={chapter}
            shown={shown}
            isColouredByRole={isColouredByRole}
            pickedWord={pickedWord}
            hot={hot}
            onHover={setHot}
          />
          <HoverStatus chapter={chapter} hot={hot} />
        </>
      )}
      {chapter && !isSideBySide && (
        <Inline chapter={chapter} shown={shown} pickedWord={pickedWord} />
      )}
    </div>
  );
}
