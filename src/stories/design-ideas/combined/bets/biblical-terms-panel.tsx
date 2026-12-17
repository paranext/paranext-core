/**
 * The Biblical terms tab (Simple mode), laid out like the Comments tab: a caption with the filters
 * as small dropdowns (terms filter · range · biblical terms list), a find field and a ⋮ menu with
 * the original sketch's Edit and View items; then the terms and a status line. In a narrow column
 * each term takes two rows (term and gloss, then renderings); from {@link WIDE_AT_PX} wide the list
 * becomes the original sketch's one-line-per-term table. Each comparative text chosen adds a
 * "Renderings <short name>" column. Clicking a term shows its occurrences in the project editor's
 * place; clicking it again goes back to the text.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from 'platform-bible-react';
import { includes } from 'platform-bible-utils';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  CircleCheck,
  CircleX,
  EllipsisVertical,
  Maximize2,
  MessageSquare,
  Pencil,
  Search,
  TextSearch,
  X,
} from 'lucide-react';
import {
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  type CardSelection,
  cardSelectionClassName,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { HighlightPanel } from '../combined-highlight-panel.component';
import { COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import {
  BIBLICAL_TERMS,
  BIBLICAL_TERMS_OWNER,
  type BiblicalTerm,
  COMPARATIVE_TEXTS,
  type ComparativeText,
  findRenderings,
  findTerm,
  termCounts,
  termOccurrences,
  termsStore,
  type TermsSnapshot,
  useTermsStore,
} from './biblical-terms-data';
import {
  BiblicalTermOccurrences,
  OccurrencesActions,
  filteredOccurrences,
  type OccurrenceFilter,
  OccurrenceFilterToggle,
  TermTitle,
} from './biblical-terms-occurrences';
import { EditRenderingsDialog } from './biblical-terms-edit-renderings';
import { ComparativeTextsDialog } from './biblical-terms-comparative-texts';
import { BiblicalTermsFullScreen } from './biblical-terms-full-screen';
import { requestComments, threadsOnVerse, useCommentSummaries } from '../combined-comments.store';

/** From this width (of the tab's own content) the terms show as a table. */
const WIDE_AT_PX = 560;

const STRINGS = {
  filters: 'Filters',
  termsFilter: 'Terms filter',
  rangeFilter: 'Verses filter',
  listFilter: 'Biblical terms list',
  clearFilters: 'Clear filters',
  viewOptions: 'Edit and view options',
  edit: 'Edit',
  view: 'View',
  undo: 'Undo',
  redo: 'Redo',
  nothingToUndo: 'Nothing to undo yet',
  nothingToRedo: 'Nothing to redo',
  comparativeTexts: 'Comparative texts…',
  fullScreen: 'Full screen',
  findBy: 'Find by',
  transliterate: 'Transliterate terms',
  showDefinition: 'Show definition',
  showSpaces: 'Show spaces and invisible characters',
  showDomains: 'Show semantic domains column',
  alwaysAllOccurrences: 'Always show all occurrences',
  glossLanguage: 'Gloss language column',
  notInSketch: 'Not part of this design sketch',
  sampleIsGenesis1: 'Not part of this design sketch: the sample data covers Genesis 1 only',
  find: 'Find: {what}',
  noteDraft: 'Rendering discussion: {gloss} ({lemma}): ',
  headFound: 'Found',
  headTermGloss: 'Term · Gloss',
  headRenderings: 'Renderings',
  headComparative: 'Renderings {name}',
  comments: 'Comments ({count})',
  addComment: 'Add comment',
  editRenderingsTooltip: 'Edit renderings',
  barTitle: 'Biblical term:',
  occurrencesHeading: 'Occurrences',
  previousTerm: 'Previous term',
  nextTerm: 'Next term',
  firstTerm: 'This is the first term in the list',
  lastTerm: 'This is the last term in the list',
  openList: 'Open Biblical terms list…',
  headTerm: 'Term',
  headCategory: 'Category',
  headGloss: 'Gloss',
  headCounts: 'Counts',
  terms: 'Biblical terms',
  noRenderingsYet: 'No renderings yet',
  none: '—',
  comparativeTooltip: '{name} ({fullName}) renderings',
  guessed: 'Guessed',
  guessedTooltip: 'Guessed renderings are approved for the whole term',
  foundTooltip: '{ok} of {all} verses have a rendering or were denied',
  missingSr: 'Renderings missing in one or more verses',
  foundEvery: 'Renderings found in every verse',
  foundOrDenied: 'Renderings found or denied in every verse',
  guessedEvery: 'Guessed renderings found in every verse',
  noMatches: 'No terms match the filters.',
  status: '{range} · {ref}',
  termCount: '{count} terms',
  filteredCount: '{shown} of {count} terms',
};

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

type TermsFilterId = 'all' | 'missing' | 'denied' | 'guessed' | 'descriptions' | 'notes';

const TERMS_FILTERS: readonly { id: TermsFilterId; label: string }[] = [
  { id: 'all', label: 'All terms' },
  { id: 'missing', label: 'Missing renderings' },
  { id: 'denied', label: 'Denied renderings' },
  { id: 'guessed', label: 'Guessed renderings' },
  { id: 'descriptions', label: 'Rendering descriptions' },
  { id: 'notes', label: 'Discussion notes' },
];

type RangeId = 'verse' | 'chapter' | 'book' | 'allBooks';

const RANGES: readonly { id: RangeId; label: string; disabledReason?: string }[] = [
  { id: 'verse', label: 'Current verse' },
  { id: 'chapter', label: 'Current chapter' },
  { id: 'book', label: 'Current book', disabledReason: STRINGS.sampleIsGenesis1 },
  { id: 'allBooks', label: 'All books', disabledReason: STRINGS.sampleIsGenesis1 },
];

const LISTS: readonly { id: string; label: string; disabledReason?: string }[] = [
  { id: 'major', label: 'Major Biblical Terms' },
  { id: 'all', label: 'All Biblical Terms', disabledReason: STRINGS.notInSketch },
  { id: 'project', label: 'Project Biblical Terms', disabledReason: STRINGS.notInSketch },
];

type FindById = 'gloss' | 'term' | 'transliteration' | 'renderings';

const FIND_BY: readonly { id: FindById; label: string }[] = [
  { id: 'gloss', label: 'Gloss' },
  { id: 'term', label: 'Hebrew/Greek term' },
  { id: 'transliteration', label: 'Transliteration' },
  { id: 'renderings', label: 'Renderings' },
];

type ListFilters = { terms: TermsFilterId; range: RangeId; search: string };

const FIRST_FILTERS: ListFilters = { terms: 'all', range: 'chapter', search: '' };

/** The text the find field searches for a term. */
function findText(term: BiblicalTerm, snap: TermsSnapshot, findBy: FindById): string {
  if (findBy === 'term') return term.lemma;
  if (findBy === 'transliteration') return term.transliteration;
  if (findBy === 'renderings') return (snap.renderings[term.id] ?? []).join('\n');
  return term.gloss;
}

/**
 * Gives a disabled control its reason as a tooltip: a disabled control gets no pointer events, so a
 * span around it carries the title. Without a `reason` the control is returned as it is.
 */
function WithReason({ reason, children }: { reason: string | undefined; children: ReactNode }) {
  if (!reason) return children;
  return (
    <span className="tw:block" title={reason}>
      {children}
    </span>
  );
}

/** A filter in the caption, as a small dropdown trigger: its value with a chevron. */
function FilterChipTrigger({ name, value }: { name: string; value: string }) {
  return (
    <DropdownMenuTrigger asChild>
      <Button
        variant="ghost"
        size="sm"
        className="tw:h-6 tw:max-w-56 tw:min-w-0 tw:shrink tw:gap-0.5 tw:px-1 tw:text-xs tw:font-medium"
        aria-label={`${name}: ${value}`}
      >
        <span className="tw:truncate">{value}</span>
        <ChevronDown className="tw:size-3 tw:shrink-0" />
      </Button>
    </DropdownMenuTrigger>
  );
}

/** A choice in a caption filter: a check on the one in use, and a reason on one it can't be. */
function FilterItem({
  label,
  isChecked,
  disabledReason,
  onSelect,
}: {
  label: string;
  isChecked: boolean;
  disabledReason?: string;
  onSelect: () => void;
}) {
  return (
    <WithReason reason={disabledReason}>
      <DropdownMenuItem disabled={!!disabledReason} onSelect={onSelect}>
        <Check className={`tw:size-4 ${isChecked ? '' : 'tw:invisible'}`} />
        {label}
      </DropdownMenuItem>
    </WithReason>
  );
}

type RowProps = {
  term: BiblicalTerm;
  /** Starts each row's element id, so the tab's list and the full-screen table can both show. */
  idPrefix: string;
  /** In the full-screen table, whether the row is the selected term; the tab leaves it out. */
  isSelected?: boolean;
  snap: TermsSnapshot;
  verses: readonly string[];
  comparativeTexts: readonly ComparativeText[];
  isTransliterated: boolean;
  isDefinitionShown: boolean;
  isCursor: boolean;
  onClick: () => void;
  /** Opens Edit renderings for the term. */
  onDoubleClick: () => void;
};

/**
 * A row's selection: in the tab, the editor's (the term whose occurrences show, or showed last); in
 * the full-screen table, whether it is the selected term.
 */
function rowSelection(editorSelection: CardSelection, isSelected: boolean | undefined) {
  if (isSelected === undefined) return editorSelection;
  return isSelected ? 'active' : undefined;
}

const CURSOR_RING =
  'tw:group-focus-within/terms:outline-2 tw:group-focus-within/terms:-outline-offset-2 tw:group-focus-within/terms:outline-ring';

/** What the editor bar's Comments and Edit do: the tab's own, kept current on every render. */
type TermActionHandlers = {
  onComments: (term: BiblicalTerm) => void;
  onEdit: (termId: string) => void;
};

/**
 * Comments and Edit for the open term, in the editor's bar: the comments button is filled in the
 * primary colour while the term has comments. The bar keeps the element it was given, so the
 * buttons read the term's comments and the tab's handlers when they render and are clicked.
 */
function TermActions({
  termId,
  handlersRef,
}: {
  termId: string;
  handlersRef: RefObject<TermActionHandlers | undefined>;
}) {
  const commentSummaries = useCommentSummaries();
  const term = findTerm(termId);
  if (!term) return undefined;
  const commentCount = threadsOnVerse(commentSummaries, COMBINED_CHAPTER, term.verses[0]).length;
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="tw:h-7 tw:shrink-0"
        onClick={() => handlersRef.current?.onComments(term)}
      >
        {commentCount ? (
          <MessageSquare className="tw:fill-primary tw:text-primary" />
        ) : (
          <MessageSquare />
        )}
        {commentCount ? fill(STRINGS.comments, { count: commentCount }) : STRINGS.addComment}
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="tw:h-7 tw:shrink-0"
        title={STRINGS.editRenderingsTooltip}
        onClick={() => handlersRef.current?.onEdit(term.id)}
      >
        <Pencil />
        {STRINGS.edit}
      </Button>
    </>
  );
}

/** The term as the list shows it: its lemma, or its transliteration when View asks for it. */
function TermName({
  term,
  isTransliterated,
  className,
}: {
  term: BiblicalTerm;
  isTransliterated: boolean;
  className?: string;
}) {
  if (isTransliterated)
    return <span className={`tw:italic ${className ?? ''}`}>{term.transliteration}</span>;
  return (
    <span lang="hbo" dir="rtl" className={className}>
      {term.lemma}
    </span>
  );
}

export function Renderings({
  renderings,
  isGuessed,
}: {
  renderings: readonly string[];
  isGuessed: boolean;
}) {
  if (!renderings.length)
    return <span className="tw:text-muted-foreground tw:italic">{STRINGS.noRenderingsYet}</span>;
  return (
    <>
      <span className={isGuessed ? 'tw:italic' : ''}>{renderings.join('; ')}</span>
      {isGuessed && (
        <span
          title={STRINGS.guessedTooltip}
          className="tw:ms-1.5 tw:inline-block tw:rounded-full tw:border tw:border-dashed tw:border-muted-foreground tw:px-1.5 tw:text-[11px] tw:font-semibold tw:text-muted-foreground"
        >
          {STRINGS.guessed}
        </span>
      )}
    </>
  );
}

/** A comparative text's renderings of a term, or a dash when it has none. */
function comparativeRenderings(text: ComparativeText, termId: string): string {
  const renderings = text.renderings[termId] ?? [];
  return renderings.length ? renderings.join('; ') : STRINGS.none;
}

/**
 * A term on two rows: found count, term and gloss, then its renderings; below them a line for each
 * comparative text.
 */
function NarrowTermRow({
  term,
  idPrefix,
  isSelected,
  snap,
  verses,
  comparativeTexts,
  isTransliterated,
  isDefinitionShown,
  isCursor,
  onClick,
  onDoubleClick,
}: RowProps) {
  const selection = rowSelection(useCardSelection(BIBLICAL_TERMS_OWNER, term.id), isSelected);
  const counts = termCounts(snap, term, verses);
  const isMissing = counts.ok < counts.all;
  return (
    // The listbox handles the keyboard (arrow keys and Enter); a click opens the term too.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <div
      id={`${idPrefix}${term.id}`}
      data-term-id={term.id}
      role="option"
      tabIndex={-1}
      aria-selected={selection === 'active'}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={`tw:grid tw:cursor-default tw:grid-cols-[52px_minmax(0,1fr)] tw:border-b tw:py-1.5 tw:ps-3 tw:pe-2.5 ${
        cardSelectionClassName(selection) || 'tw:hover:bg-muted/50'
      } ${isCursor ? CURSOR_RING : ''}`}
    >
      <span
        title={fill(STRINGS.foundTooltip, counts)}
        className={`tw:row-span-2 tw:flex tw:items-start tw:gap-1 tw:pt-0.5 tw:text-xs tw:tabular-nums ${
          isMissing ? 'tw:text-destructive' : 'tw:text-muted-foreground'
        }`}
      >
        {isMissing ? (
          <CircleX className="tw:mt-px tw:size-3.5 tw:shrink-0" />
        ) : (
          <CircleCheck className="tw:mt-px tw:size-3.5 tw:shrink-0 tw:text-green-700" />
        )}
        <span>
          {isMissing ? <b className="tw:font-semibold">{counts.ok}</b> : counts.ok}/{counts.all}
        </span>
      </span>
      <div className="tw:flex tw:min-w-0 tw:items-baseline tw:gap-2">
        <TermName
          term={term}
          isTransliterated={isTransliterated}
          className="tw:text-[14.5px] tw:font-semibold tw:whitespace-nowrap"
        />
        <span className="tw:truncate tw:text-[13px] tw:text-muted-foreground">{term.gloss}</span>
      </div>
      {isDefinitionShown && (
        <div className="tw:col-start-2 tw:text-xs tw:text-muted-foreground">{term.definition}</div>
      )}
      <div className="tw:col-start-2 tw:mt-0.5 tw:text-[13.5px] tw:leading-snug tw:break-words">
        <Renderings
          renderings={snap.renderings[term.id] ?? []}
          isGuessed={snap.guessedTermIds.includes(term.id)}
        />
      </div>
      {comparativeTexts.map((text) => (
        <div
          key={text.shortName}
          title={fill(STRINGS.comparativeTooltip, {
            name: text.shortName,
            fullName: text.fullName,
          })}
          className="tw:col-start-2 tw:text-[12.5px] tw:leading-snug tw:break-words tw:text-muted-foreground"
        >
          <span className="tw:me-1.5 tw:text-[11px] tw:font-semibold">{text.shortName}</span>
          {comparativeRenderings(text, term.id)}
        </div>
      ))}
    </div>
  );
}

/** A term on one table row, as the original sketch's table. */
function WideTermRow({
  term,
  idPrefix,
  isSelected,
  snap,
  verses,
  comparativeTexts,
  isTransliterated,
  isDefinitionShown,
  isCursor,
  onClick,
  onDoubleClick,
}: RowProps) {
  const selection = rowSelection(useCardSelection(BIBLICAL_TERMS_OWNER, term.id), isSelected);
  const counts = termCounts(snap, term, verses);
  const isMissing = counts.ok < counts.all;
  const isGuessed = snap.guessedTermIds.includes(term.id);
  const renderings = snap.renderings[term.id] ?? [];
  let found = (
    <span title={STRINGS.foundEvery} aria-label={STRINGS.foundEvery}>
      ✓
    </span>
  );
  if (isMissing) found = <span className="tw:sr-only">{STRINGS.missingSr}</span>;
  else if (counts.denied > 0)
    found = (
      <span title={STRINGS.foundOrDenied} aria-label={STRINGS.foundOrDenied}>
        ✓ˣ
      </span>
    );
  else if (isGuessed)
    found = (
      <span title={STRINGS.guessedEvery} aria-label={STRINGS.guessedEvery}>
        ?
      </span>
    );
  return (
    // The table handles the keyboard (arrow keys and Enter); a click opens the term too.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <tr
      id={`${idPrefix}${term.id}`}
      data-term-id={term.id}
      aria-selected={selection === 'active'}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={`tw:cursor-default tw:border-b ${
        cardSelectionClassName(selection) ||
        (isMissing ? 'tw:bg-destructive/5 tw:hover:bg-muted/50' : 'tw:hover:bg-muted/50')
      } ${isCursor ? CURSOR_RING : ''}`}
    >
      <TableCell className="tw:w-[1%] tw:px-2 tw:py-1 tw:text-center">{found}</TableCell>
      <TableCell className="tw:px-2 tw:py-1 tw:font-medium">
        <TermName term={term} isTransliterated={isTransliterated} />
      </TableCell>
      <TableCell className="tw:px-2 tw:py-1">{term.category}</TableCell>
      <TableCell className="tw:px-2 tw:py-1">
        {term.gloss}
        {isDefinitionShown && (
          <div className="tw:text-xs tw:text-muted-foreground">{term.definition}</div>
        )}
      </TableCell>
      <TableCell className="tw:px-2 tw:py-1 tw:tabular-nums">
        {counts.ok}/{counts.all}
      </TableCell>
      <TableCell className="tw:px-2 tw:py-1 tw:whitespace-pre">
        {renderings.length ? (
          <span className={isGuessed ? 'tw:text-muted-foreground tw:italic' : ''}>
            {renderings.join('    ')}
          </span>
        ) : (
          <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.noRenderingsYet}</span>
        )}
      </TableCell>
      {comparativeTexts.map((text) => (
        <TableCell key={text.shortName} className="tw:px-2 tw:py-1 tw:text-muted-foreground">
          {comparativeRenderings(text, term.id)}
        </TableCell>
      ))}
    </tr>
  );
}

/** Whether the element is at least {@link WIDE_AT_PX} wide; keeps its answer while hidden (0 wide). */
function useIsWide(ref: RefObject<HTMLElement | null>) {
  const [isWide, setIsWide] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? 0;
      // A hidden dock tab measures 0 wide: keep the current layout until it shows again.
      if (width > 0) setIsWide(width >= WIDE_AT_PX);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return isWide;
}

export function BiblicalTermsPanel() {
  const { verses, location, focus, takeover, highlight, showHighlight, showProjectText } =
    useCombinedEditor();
  const snap = useTermsStore();
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const rootRef = useRef<HTMLDivElement>(null);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const listRef = useRef<HTMLDivElement>(null);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const fullScreenListRef = useRef<HTMLDivElement>(null);
  const isWide = useIsWide(rootRef);
  const [cursorId, setCursorId] = useState(BIBLICAL_TERMS[0].id);
  const [editTermId, setEditTermId] = useState<string | undefined>(undefined);
  // A rendering Add rendering took from the occurrences, added in Edit renderings but not saved.
  const [addedRendering, setAddedRendering] = useState<string | undefined>(undefined);
  const openEditRenderings = (termId: string, added?: string) => {
    setAddedRendering(added);
    setEditTermId(termId);
  };
  const termActionsRef = useRef<TermActionHandlers | undefined>(undefined);
  const [occurrenceFilter, setOccurrenceFilter] = useState<OccurrenceFilter>('all');
  const [filters, setFilters] = useState(FIRST_FILTERS);
  const [findBy, setFindBy] = useState<FindById>('gloss');
  const [comparativeNames, setComparativeNames] = useState<readonly string[]>([]);
  const [isComparativeOpen, setIsComparativeOpen] = useState(false);
  const [isTransliterated, setIsTransliterated] = useState(false);
  const [isDefinitionShown, setIsDefinitionShown] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const commentSummaries = useCommentSummaries();

  const current = focus ?? takeover ?? highlight;
  const activeTermId = current?.owner === BIBLICAL_TERMS_OWNER ? current.cardId : undefined;
  // The term whose occurrences the project text highlights; the editor lists them beside the text.
  const highlightedTermId =
    highlight?.owner === BIBLICAL_TERMS_OWNER ? highlight.cardId : undefined;

  const comparativeTexts = comparativeNames
    .map((name) => COMPARATIVE_TEXTS.find((text) => text.shortName === name))
    .filter((text): text is ComparativeText => !!text);

  const search = filters.search.trim().toLowerCase();
  const isFiltered =
    filters.terms !== FIRST_FILTERS.terms || filters.range !== FIRST_FILTERS.range || search !== '';
  const passesTermsFilter = (term: BiblicalTerm) => {
    const counts = termCounts(snap, term, verses);
    switch (filters.terms) {
      case 'missing':
        return counts.ok < counts.all;
      case 'denied':
        return counts.denied > 0;
      case 'guessed':
        return snap.guessedTermIds.includes(term.id);
      case 'descriptions':
        return !!snap.descriptions[term.id]?.trim();
      case 'notes':
        return !!term.hasNote;
      default:
        return true;
    }
  };
  const passesRange = (term: BiblicalTerm) =>
    filters.range !== 'verse' ||
    (location.chapter === COMBINED_CHAPTER && term.verses.includes(location.verse));
  // The term whose occurrences show stays listed, so a deny or an added rendering that takes it out
  // of the filter doesn't lose the user's place.
  const shown = BIBLICAL_TERMS.filter(
    (term) =>
      term.id === activeTermId ||
      (passesTermsFilter(term) &&
        passesRange(term) &&
        (!search || includes(findText(term, snap, findBy).toLowerCase(), search))),
  );
  const cursorTermId = shown.some((term) => term.id === cursorId) ? cursorId : shown[0]?.id;
  const cursorTerm = BIBLICAL_TERMS.find((term) => term.id === cursorTermId);

  /**
   * Highlights a term's occurrences (those All or Missing keeps) in the project text, under a bar
   * with the term, Comments, Edit and Previous and Next occurrence, and lists them beside the text.
   * `selectedMatch` keeps an occurrence selected, as when the occurrences change while the term
   * shows.
   */
  const openTerm = (termId: string, selectedMatch?: number): void => {
    const term = findTerm(termId);
    const matches = term
      ? filteredOccurrences(snap, term, verses, occurrenceFilter).map((occurrence) => ({
          verse: occurrence.verse,
          ...(occurrence.start !== undefined &&
            occurrence.end !== undefined && {
              text: (verses[occurrence.verse - 1] ?? '').slice(occurrence.start, occurrence.end),
              start: occurrence.start,
            }),
        }))
      : [];
    showHighlight({
      owner: BIBLICAL_TERMS_OWNER,
      cardId: termId,
      matches,
      selectedMatch:
        selectedMatch !== undefined && selectedMatch < matches.length ? selectedMatch : undefined,
      title: (
        <span className="tw:flex tw:items-baseline tw:gap-1.5">
          <span className="tw:font-normal">{STRINGS.barTitle}</span>
          <TermTitle termId={termId} />
        </span>
      ),
      actions: <TermActions termId={termId} handlersRef={termActionsRef} />,
      openTab: { tabId: 'combined-biblical-terms-tab', label: 'Biblical terms' },
      stepsThroughMatches: true,
    });
  };

  /** The term before or after the selected one in the list, selected and opened. */
  const cursorIndex = shown.findIndex((term) => term.id === cursorTermId);
  const stepTerm = (by: number) => {
    const term = shown[cursorIndex + by];
    if (!term) return;
    setCursorId(term.id);
    openTerm(term.id);
    listRef.current
      ?.querySelector(`[data-term-id="${term.id}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  };
  const termSteps = [
    {
      by: -1,
      label: STRINGS.previousTerm,
      disabledReason: STRINGS.firstTerm,
      icon: <ArrowUp />,
    },
    { by: 1, label: STRINGS.nextTerm, disabledReason: STRINGS.lastTerm, icon: <ArrowDown /> },
  ];

  // An added rendering, a deny or an edited verse changes the occurrences: the highlight follows.
  const highlightedTerm = highlightedTermId ? findTerm(highlightedTermId) : undefined;
  const occurrenceKey = highlightedTerm
    ? JSON.stringify(termOccurrences(snap, highlightedTerm, verses))
    : '';
  useEffect(() => {
    if (highlightedTermId) openTerm(highlightedTermId, highlight?.selectedMatch);
    // Only a change in the occurrences calls for it; `openTerm` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occurrenceKey]);
  // All or Missing changes which occurrences are matches: the highlight follows, from none selected.
  const shownFilter = useRef(occurrenceFilter);
  useEffect(() => {
    if (shownFilter.current === occurrenceFilter) return;
    shownFilter.current = occurrenceFilter;
    if (highlightedTermId) openTerm(highlightedTermId);
    // Only a change of filter calls for it; `openTerm` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occurrenceFilter]);

  const toggleTerm = (termId: string) => {
    setCursorId(termId);
    if (activeTermId === termId) showProjectText();
    else openTerm(termId);
  };

  /** The keyboard in the tab's list, or (`isInFullScreen`) in the full-screen table. */
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>, isInFullScreen: boolean) => {
    if (event.key === 'Escape' && activeTermId && !isInFullScreen) {
      event.preventDefault();
      showProjectText();
      return;
    }
    // Enter on a row's own button (its note) is that button's, not the list's.
    if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      if (cursorTermId && !isInFullScreen) toggleTerm(cursorTermId);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!shown.length) return;
    const index = shown.findIndex((term) => term.id === cursorTermId);
    const next =
      shown[Math.max(0, Math.min(shown.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))];
    setCursorId(next.id);
    // While a term's occurrences show in the editor's place, the arrow keys move them to the next
    // term; the full-screen dialog shows the selected term's own.
    if (activeTermId && !isInFullScreen) openTerm(next.id);
    (isInFullScreen ? fullScreenListRef : listRef).current
      ?.querySelector(`[data-term-id="${next.id}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  };

  /**
   * The term's rendering discussion, in a comment dialog over the tab: the first verse's comments
   * (its first unresolved thread), or (when it has none, or `isNew`) a new comment there.
   */
  const openTermComments = (term: BiblicalTerm, isNew = false) => {
    setCursorId(term.id);
    const verse = term.verses[0];
    const threads = threadsOnVerse(commentSummaries, COMBINED_CHAPTER, verse);
    if (threads.length > 0 && !isNew) {
      const thread = threads.find((candidate) => !candidate.isResolved) ?? threads[0];
      requestComments({ kind: 'dialog', chapter: COMBINED_CHAPTER, verse, threadId: thread.id });
      return;
    }
    const text = verses[verse - 1] ?? '';
    const span = findRenderings(text, snap.renderings[term.id] ?? [])[0];
    requestComments({
      kind: 'dialog',
      chapter: COMBINED_CHAPTER,
      verse,
      isNew: true,
      anchorText: span ? text.slice(span.start, span.end) : undefined,
      draft: fill(STRINGS.noteDraft, { gloss: term.gloss, lemma: term.lemma }),
    });
  };

  termActionsRef.current = { onComments: openTermComments, onEdit: openEditRenderings };

  const rowProps = (term: BiblicalTerm, isInFullScreen: boolean) => ({
    term,
    idPrefix: isInFullScreen ? 'biblical-terms-full-screen-row-' : 'biblical-terms-row-',
    isSelected: isInFullScreen ? term.id === cursorTermId : undefined,
    snap,
    verses,
    comparativeTexts,
    isTransliterated,
    isDefinitionShown,
    isCursor: term.id === cursorTermId,
    onClick: () => (isInFullScreen ? setCursorId(term.id) : toggleTerm(term.id)),
    // A double-click's two clicks toggle the term open and closed again; keep its occurrences
    // showing behind the dialog.
    onDoubleClick: () => {
      setCursorId(term.id);
      if (!isInFullScreen) openTerm(term.id);
      openEditRenderings(term.id);
    },
  });

  const rangeLabel = RANGES.find((range) => range.id === filters.range)?.label ?? '';
  const termsLabel = TERMS_FILTERS.find((filter) => filter.id === filters.terms)?.label ?? '';
  const findByLabel = FIND_BY.find((option) => option.id === findBy)?.label ?? '';
  const reference =
    filters.range === 'verse'
      ? `${COMBINED_BOOK} ${location.chapter}:${location.verse}`
      : `${COMBINED_BOOK} ${COMBINED_CHAPTER}`;

  const notInSketchItem = (label: string) => (
    <WithReason reason={STRINGS.notInSketch}>
      <DropdownMenuItem disabled>{label}</DropdownMenuItem>
    </WithReason>
  );

  /** The caption, the terms and the status line: in the tab, or always as a table in full screen. */
  const renderTerms = (isInFullScreen: boolean) => {
    const asTable = isInFullScreen || isWide;
    const { idPrefix } = rowProps(BIBLICAL_TERMS[0], isInFullScreen);
    return (
      <div className="tw:flex tw:h-full tw:min-h-0 tw:flex-col tw:bg-background tw:font-sans tw:text-sm tw:text-foreground">
        <div className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-1 tw:border-b tw:p-1">
          {/* The caption: the terms filter, the range and the biblical terms list as dropdowns, and
            Clear filters while they differ from the start. Narrow, it takes a row of its own. */}
          <div
            role="group"
            aria-label={STRINGS.filters}
            className="tw:flex tw:min-w-0 tw:items-center tw:gap-1"
          >
            <span className="tw:flex tw:min-w-0 tw:items-center tw:text-xs tw:font-medium tw:text-muted-foreground">
              <DropdownMenu>
                <FilterChipTrigger name={STRINGS.termsFilter} value={termsLabel} />
                <DropdownMenuContent align="start">
                  {TERMS_FILTERS.map((filter) => (
                    <FilterItem
                      key={filter.id}
                      label={filter.label}
                      isChecked={filters.terms === filter.id}
                      onSelect={() => setFilters({ ...filters, terms: filter.id })}
                    />
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <span className="tw:shrink-0 tw:px-0.5" aria-hidden>
                ·
              </span>
              <DropdownMenu>
                <FilterChipTrigger name={STRINGS.rangeFilter} value={rangeLabel} />
                <DropdownMenuContent align="start">
                  {RANGES.map((range) => (
                    <FilterItem
                      key={range.id}
                      label={range.label}
                      isChecked={filters.range === range.id}
                      disabledReason={range.disabledReason}
                      onSelect={() => setFilters({ ...filters, range: range.id })}
                    />
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <span className="tw:shrink-0 tw:px-0.5" aria-hidden>
                ·
              </span>
              <DropdownMenu>
                <FilterChipTrigger name={STRINGS.listFilter} value={LISTS[0].label} />
                <DropdownMenuContent align="start">
                  {LISTS.map((list) => (
                    <FilterItem
                      key={list.id}
                      label={list.label}
                      isChecked={list.id === LISTS[0].id}
                      disabledReason={list.disabledReason}
                      onSelect={() => {}}
                    />
                  ))}
                  <DropdownMenuSeparator />
                  <WithReason reason={STRINGS.notInSketch}>
                    <DropdownMenuItem disabled>{STRINGS.openList}</DropdownMenuItem>
                  </WithReason>
                </DropdownMenuContent>
              </DropdownMenu>
              {isFiltered && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="tw:size-6 tw:shrink-0"
                      aria-label={STRINGS.clearFilters}
                      onClick={() => setFilters(FIRST_FILTERS)}
                    >
                      <X className="tw:size-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{STRINGS.clearFilters}</TooltipContent>
                </Tooltip>
              )}
            </span>
          </div>
          <div className="tw:relative tw:min-w-24 tw:flex-1 tw:basis-24">
            <Search className="tw:pointer-events-none tw:absolute tw:start-2 tw:top-2 tw:size-4 tw:text-muted-foreground" />
            <Input
              className="tw:h-8 tw:w-full tw:ps-7 tw:pe-1.5"
              placeholder={fill(STRINGS.find, { what: findByLabel })}
              aria-label={fill(STRINGS.find, { what: findByLabel })}
              title={fill(STRINGS.find, { what: findByLabel })}
              value={filters.search}
              onChange={(event) => setFilters({ ...filters, search: event.target.value })}
            />
          </div>
          <div className="tw:ms-auto tw:flex tw:items-center tw:gap-1">
            {/* Previous and Next term: select the term and highlight its occurrences. */}
            {!isInFullScreen &&
              termSteps.map((step) => {
                const isDisabled = !shown[cursorIndex + step.by];
                return (
                  // A disabled button gets no pointer events, so the span carries its tooltip.
                  <span
                    key={step.by}
                    className="tw:inline-flex"
                    title={isDisabled ? step.disabledReason : step.label}
                  >
                    <Button
                      variant="ghost"
                      size="icon"
                      className="tw:size-7"
                      aria-label={step.label}
                      disabled={isDisabled}
                      onClick={() => stepTerm(step.by)}
                    >
                      {step.icon}
                    </Button>
                  </span>
                );
              })}
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="tw:size-8"
                      aria-label={STRINGS.viewOptions}
                      // Keep the words selected in the occurrences for Add rendering: a mouse-down
                      // on the button would otherwise clear them first.
                      onMouseDown={(event) => event.preventDefault()}
                    >
                      <EllipsisVertical />
                    </Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>{STRINGS.viewOptions}</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{STRINGS.edit}</DropdownMenuLabel>
                <WithReason reason={snap.canUndo ? undefined : STRINGS.nothingToUndo}>
                  <DropdownMenuItem disabled={!snap.canUndo} onSelect={termsStore.undo}>
                    {STRINGS.undo}
                  </DropdownMenuItem>
                </WithReason>
                <WithReason reason={snap.canRedo ? undefined : STRINGS.nothingToRedo}>
                  <DropdownMenuItem disabled={!snap.canRedo} onSelect={termsStore.redo}>
                    {STRINGS.redo}
                  </DropdownMenuItem>
                </WithReason>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>{STRINGS.view}</DropdownMenuLabel>
                {!isInFullScreen && (
                  <DropdownMenuItem onSelect={() => setIsFullScreen(true)}>
                    <Maximize2 className="tw:size-4" />
                    {STRINGS.fullScreen}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => setIsComparativeOpen(true)}>
                  {STRINGS.comparativeTexts}
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <TextSearch className="tw:size-4" />
                    {STRINGS.findBy}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup
                      value={findBy}
                      onValueChange={(value) =>
                        setFindBy(FIND_BY.find((option) => option.id === value)?.id ?? 'gloss')
                      }
                    >
                      {FIND_BY.map((option) => (
                        <DropdownMenuRadioItem key={option.id} value={option.id}>
                          {option.label}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuCheckboxItem
                  checked={isTransliterated}
                  onCheckedChange={(checked) => setIsTransliterated(checked === true)}
                >
                  {STRINGS.transliterate}
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={isDefinitionShown}
                  onCheckedChange={(checked) => setIsDefinitionShown(checked === true)}
                >
                  {STRINGS.showDefinition}
                </DropdownMenuCheckboxItem>
                {notInSketchItem(STRINGS.showSpaces)}
                {notInSketchItem(STRINGS.showDomains)}
                {notInSketchItem(STRINGS.alwaysAllOccurrences)}
                {notInSketchItem(STRINGS.glossLanguage)}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {!asTable && shown.length > 0 && (
          <div
            aria-hidden
            className="tw:grid tw:shrink-0 tw:grid-cols-[52px_minmax(0,1fr)] tw:border-b tw:py-1 tw:ps-3 tw:pe-2.5 tw:text-[11.5px] tw:leading-snug tw:font-semibold tw:text-muted-foreground"
          >
            <span>{STRINGS.headFound}</span>
            <span>{STRINGS.headTermGloss}</span>
            <span className="tw:col-start-2">{STRINGS.headRenderings}</span>
            {comparativeTexts.map((text) => (
              <span key={text.shortName} className="tw:col-start-2">
                {fill(STRINGS.headComparative, { name: text.shortName })}
              </span>
            ))}
          </div>
        )}
        {shown.length === 0 && (
          <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:items-center tw:gap-2 tw:p-6 tw:text-center tw:text-muted-foreground">
            <p>{STRINGS.noMatches}</p>
            <Button variant="outline" size="sm" onClick={() => setFilters(FIRST_FILTERS)}>
              {STRINGS.clearFilters}
            </Button>
          </div>
        )}
        {shown.length > 0 && asTable && (
          <div
            ref={isInFullScreen ? fullScreenListRef : listRef}
            className="tw:min-h-0 tw:flex-1 tw:overflow-auto"
          >
            <Table
              aria-label={STRINGS.terms}
              aria-labelledby={undefined}
              aria-activedescendant={`${idPrefix}${cursorTermId}`}
              onKeyDown={(event) => handleKeyDown(event, isInFullScreen)}
              className="tw:group/terms"
            >
              <TableHeader className="tw:sticky tw:top-0 tw:z-10 tw:bg-background">
                <tr className="tw:border-b">
                  {[
                    STRINGS.headFound,
                    STRINGS.headTerm,
                    STRINGS.headCategory,
                    STRINGS.headGloss,
                    STRINGS.headCounts,
                    STRINGS.headRenderings,
                    ...comparativeTexts.map((text) =>
                      fill(STRINGS.headComparative, { name: text.shortName }),
                    ),
                  ].map((heading) => (
                    <TableHead key={heading} className="tw:h-8 tw:px-2 tw:text-muted-foreground">
                      {heading}
                    </TableHead>
                  ))}
                </tr>
              </TableHeader>
              <TableBody>
                {shown.map((term) => (
                  <WideTermRow key={term.id} {...rowProps(term, isInFullScreen)} />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {shown.length > 0 && !asTable && (
          <div
            ref={isInFullScreen ? fullScreenListRef : listRef}
            role="listbox"
            tabIndex={0}
            aria-label={STRINGS.terms}
            aria-activedescendant={`${idPrefix}${cursorTermId}`}
            onKeyDown={(event) => handleKeyDown(event, isInFullScreen)}
            className="tw:group/terms tw:min-h-0 tw:flex-1 tw:overflow-auto tw:outline-none"
          >
            {shown.map((term) => (
              <NarrowTermRow key={term.id} {...rowProps(term, isInFullScreen)} />
            ))}
          </div>
        )}
        <div className="tw:flex tw:shrink-0 tw:justify-between tw:gap-2 tw:border-t tw:px-2.5 tw:py-1 tw:text-xs tw:whitespace-nowrap tw:text-muted-foreground">
          <span className="tw:truncate">
            {fill(STRINGS.status, { range: rangeLabel, ref: reference })}
          </span>
          <span>
            {shown.length < BIBLICAL_TERMS.length
              ? fill(STRINGS.filteredCount, { shown: shown.length, count: BIBLICAL_TERMS.length })
              : fill(STRINGS.termCount, { count: BIBLICAL_TERMS.length })}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div ref={rootRef} className="tw:h-full tw:min-h-0">
      {renderTerms(false)}
      {highlightedTermId && (
        <HighlightPanel
          title={
            <span className="tw:flex tw:items-center tw:gap-3">
              {STRINGS.occurrencesHeading}
              <OccurrenceFilterToggle value={occurrenceFilter} onChange={setOccurrenceFilter} />
            </span>
          }
          actions={
            <OccurrencesActions
              termId={highlightedTermId}
              onAddRendering={(text) => openEditRenderings(highlightedTermId, text)}
            />
          }
          onClose={showProjectText}
        >
          <BiblicalTermOccurrences
            key={highlightedTermId}
            termId={highlightedTermId}
            filter={occurrenceFilter}
          />
        </HighlightPanel>
      )}
      <BiblicalTermsFullScreen
        isOpen={isFullScreen}
        onClose={() => setIsFullScreen(false)}
        termId={cursorTermId}
        termsTable={renderTerms(true)}
        onOpenThread={(verse, threadId) =>
          requestComments({ kind: 'dialog', chapter: COMBINED_CHAPTER, verse, threadId })
        }
        onAddComment={() => cursorTerm && openTermComments(cursorTerm, true)}
        onEdit={() => cursorTermId && openEditRenderings(cursorTermId)}
        onAddRendering={(text) => cursorTermId && openEditRenderings(cursorTermId, text)}
      />
      <EditRenderingsDialog
        termId={editTermId}
        addedRendering={addedRendering}
        onClose={() => {
          setEditTermId(undefined);
          setAddedRendering(undefined);
        }}
      />
      <ComparativeTextsDialog
        isOpen={isComparativeOpen}
        chosen={comparativeNames}
        onClose={() => setIsComparativeOpen(false)}
        onChoose={setComparativeNames}
      />
    </div>
  );
}
