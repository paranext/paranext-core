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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  DropdownMenuTrigger,
} from 'platform-bible-react';
import { includes } from 'platform-bible-utils';
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  CircleCheck,
  Columns3,
  CircleX,
  ListTree,
  Maximize2,
  MessageSquare,
  Pencil,
  TextSearch,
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
  type HighlightMatch,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { HighlightPanel } from '../combined-highlight-panel.component';
import { useInterfaceMode } from '../combined-interface-mode';
import { ChapterScopeToggle, OccurrencesHeading } from './exegetical-occurrences.component';
import type { OccurrenceScope, WordScript } from './exegetical-store';
import { WordScriptToggle } from './exegetical-dictionary.component';
import { useOccurrencesPlace } from '../combined-occurrences-place.option';
import { useIsWiderScopeExpandedOnly } from '../combined-list-scope.option';
import {
  WRAPPING_BAR_ACTION_LABEL_CLASS_NAME,
  WRAPPING_BAR_FIRST_ACTION_LABEL_CLASS_NAME,
  WRAPPING_BAR_SECOND_ACTION_LABEL_CLASS_NAME,
} from '../combined-project-text.component';
import { LIST_STEP_SHORTCUTS, steppedIndex, useListStepper } from '../combined-list-steps';
import {
  EditFlyout,
  FilterChoice,
  FilterDropdown,
  ToolFilterBar,
  useFilterHistory,
} from '../combined-tool-filter-bar';
import { COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import { isSameChapter } from './exegetical-chapters';
import { useDraftedVersesOf, useDraftVerses } from '../combined-draft-verses';
import {
  BIBLICAL_TERMS_OWNER,
  type BiblicalTerm,
  COMPARATIVE_TEXTS,
  type ComparativeText,
  findRenderings,
  findTerm,
  isGenesisTerm,
  termChapter,
  termCounterparts,
  sumOfTermCounts,
  termOccurrences,
  termScript,
  termsInAllBooks,
  termsInBook,
  termsInChapter,
  termsStore,
  type TermsSnapshot,
  useTermsStore,
} from './biblical-terms-data';
import {
  AddRenderingButton,
  BiblicalTermOccurrences,
  OccurrencesActions,
  TermOccurrencesDrillDown,
  filteredOccurrences,
  type OccurrenceFilter,
  OccurrenceFilterToggle,
  TermTitle,
  type VerseToMark,
} from './biblical-terms-occurrences';
import { EditRenderingsDialog } from './biblical-terms-edit-renderings';
import { ComparativeTextsDialog } from './biblical-terms-comparative-texts';
import {
  DEFAULT_TERM_COLUMNS,
  SelectColumnsDialog,
  type TermColumn,
  type TermColumnId,
  termColumnLabel,
  termExtra,
  withComparativeColumns,
} from './biblical-terms-columns';
import type { UnifiedItem } from '../../home-unified.component';
import { UnifiedProjectPicker } from '../../unified-project-picker.component';
import { BiblicalTermsFullScreen } from './biblical-terms-full-screen';
import { requestComments, threadsOnVerse, useCommentSummaries } from '../combined-comments.store';
import { CARD_SELECTION_CLASS_NAME } from '../combined-selection';

/** From this width (of the tab's own content) the terms show as a table. */
const WIDE_AT_PX = 560;

const STRINGS = {
  filters: 'Filters',
  termsFilter: 'Terms filter',
  rangeFilter: 'Verses filter',
  listFilter: 'Biblical terms list',
  viewOptions: 'Edit and view options',
  edit: 'Edit',
  view: 'View',
  undo: 'Undo',
  redo: 'Redo',
  nothingToUndo: 'Nothing to undo yet',
  nothingToRedo: 'Nothing to redo',
  comparativeTexts: 'Comparative texts…',
  noComparative: 'No comparative texts',
  searchComparative: 'Search comparative texts',
  fullScreen: 'Full screen',
  findBy: 'Find by',
  showDefinition: 'Show definition',
  showDomains: 'Show semantic domains column',
  glossLanguage: 'Gloss language column',
  selectColumns: 'Select columns…',
  notInSketch: 'Not part of this design sketch',
  commentsOnlyGenesis: 'Comments in this sketch are on Genesis 1 only',
  allBooksReference: 'GEN 1, EXO 1, 1CH 29, JHN 1',
  find: 'Find: {what}',
  noteDraft: 'Rendering discussion: {gloss} ({lemma}): ',
  headFound: 'Found',
  headCount: 'Count',
  headTermGloss: 'Term · Gloss',
  sortButton: 'Sort',
  sort: 'Sort: {sort}',
  sortListOrder: 'Order',
  sortColumnOrder: '{column}, {order}',
  sortColumns: 'Sort by',
  sortOrder: 'Order',
  sortAToZ: 'A to Z',
  sortZToA: 'Z to A',
  sortLeastFoundFirst: 'Least found first',
  sortMostFoundFirst: 'Most found first',
  sortFewestFirst: 'Fewest first',
  sortMostFirst: 'Most first',
  sortBy: 'Sort by {column}',
  headRenderings: 'Renderings',
  comments: 'Comments ({count})',
  addComment: 'Add comment',
  editRenderingsTooltip: 'Edit renderings',
  barTitle: 'Biblical term:',
  expandOccurrences: 'Expand the occurrences over the project text, with whole verses',
  collapseOccurrences: 'Collapse the occurrences beside the project text',
  expand: 'Expand Biblical terms',
  previousTerm: 'Previous term',
  nextTerm: 'Next term',
  firstTerm: 'This is the first term in the list',
  lastTerm: 'This is the last term in the list',
  openList: 'Open Biblical terms list…',
  headTerm: 'Term',
  headGloss: 'Gloss',
  terms: 'Biblical terms',
  noRenderingsYet: 'No renderings yet',
  none: '—',
  comparativeTooltip: '{name} ({fullName}) renderings',
  guessed: 'Guessed',
  guessedTooltip: 'Guessed renderings are approved for the whole term',
  foundTooltip: '{ok} of {all} occurrences have a rendering or were denied',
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
  { id: 'book', label: 'Current book' },
  { id: 'allBooks', label: 'All books' },
];

const LISTS: readonly { id: string; label: string; disabledReason?: string }[] = [
  { id: 'major', label: 'Major Biblical Terms' },
  { id: 'all', label: 'All Biblical Terms', disabledReason: STRINGS.notInSketch },
  { id: 'project', label: 'Project Biblical Terms', disabledReason: STRINGS.notInSketch },
];

type FindById = 'gloss' | 'term' | 'transliteration' | 'renderings';

/** How the terms are ordered: by a column, either way, or (undefined) in the list's own order. */
type TermSort = { key: 'term' | 'gloss' | 'found' | 'count'; isDescending: boolean } | undefined;

/** The columns the narrow list's sort menu offers, each with its two orders named to fit it. */
const SORT_COLUMNS: readonly {
  key: NonNullable<TermSort>['key'];
  label: string;
  ascending: string;
  descending: string;
}[] = [
  {
    key: 'term',
    label: STRINGS.headTerm,
    ascending: STRINGS.sortAToZ,
    descending: STRINGS.sortZToA,
  },
  {
    key: 'gloss',
    label: STRINGS.headGloss,
    ascending: STRINGS.sortAToZ,
    descending: STRINGS.sortZToA,
  },
  {
    key: 'found',
    label: STRINGS.headFound,
    ascending: STRINGS.sortLeastFoundFirst,
    descending: STRINGS.sortMostFoundFirst,
  },
  {
    key: 'count',
    label: STRINGS.headCount,
    ascending: STRINGS.sortFewestFirst,
    descending: STRINGS.sortMostFirst,
  },
];

/** The value of the sort menu's first radio group with no column sorted: the list's own order. */
const LIST_ORDER = 'listOrder';

/**
 * A table heading that sorts by its column: a click sorts ascending, then descending, then back to
 * the list's order. The arrow shows the column's sort.
 */
function SortableHead({
  label,
  column,
  sort,
  onSort,
  isLabelHidden = false,
  isNarrow = false,
}: {
  label: string;
  column: NonNullable<TermSort>['key'];
  sort: TermSort;
  onSort: (sort: TermSort) => void;
  isLabelHidden?: boolean;
  /** Whether the column is only as wide as its contents, as the found mark's and count's are. */
  isNarrow?: boolean;
}) {
  const isSorted = sort?.key === column;
  let next: TermSort = { key: column, isDescending: false };
  if (isSorted) next = sort.isDescending ? undefined : { key: column, isDescending: true };
  let ariaSort: 'ascending' | 'descending' | undefined;
  if (isSorted) ariaSort = sort.isDescending ? 'descending' : 'ascending';
  let arrow: ReactNode;
  if (isSorted)
    arrow = sort.isDescending ? (
      <ArrowDown className="tw:size-3" />
    ) : (
      <ArrowUp className="tw:size-3" />
    );
  return (
    <TableHead
      aria-sort={ariaSort}
      className={`tw:h-8 tw:px-2 tw:text-muted-foreground ${isLabelHidden || isNarrow ? 'tw:w-[1%] tw:whitespace-nowrap' : ''}`}
    >
      <button
        type="button"
        title={fill(STRINGS.sortBy, { column: label })}
        className="tw:inline-flex tw:items-center tw:gap-1 tw:rounded-sm tw:hover:text-foreground tw:focus-visible:outline-2 tw:focus-visible:outline-ring"
        onClick={() => onSort(next)}
      >
        <span className={isLabelHidden ? 'tw:sr-only' : ''}>{label}</span>
        {arrow}
      </button>
    </TableHead>
  );
}

const FIND_BY: readonly { id: FindById; label: string }[] = [
  { id: 'gloss', label: 'Gloss' },
  { id: 'term', label: 'Hebrew/Greek term' },
  { id: 'transliteration', label: 'Transliteration' },
  { id: 'renderings', label: 'Renderings' },
];

type ListFilters = { terms: TermsFilterId; range: RangeId; search: string };

const FIRST_FILTERS: ListFilters = { terms: 'all', range: 'chapter', search: '' };

const sameFilters = (a: ListFilters, b: ListFilters) =>
  a.terms === b.terms && a.range === b.range && a.search === b.search;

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

type RowProps = {
  term: BiblicalTerm;
  /** Starts each row's element id, so the tab's list and the full-screen table can both show. */
  idPrefix: string;
  /** In the full-screen table, whether the row is the selected term; the tab leaves it out. */
  isSelected?: boolean;
  snap: TermsSnapshot;
  /** The term's found counts, as the Found column shows them. */
  counts: { ok: number; all: number; denied: number };
  comparativeTexts: readonly ComparativeText[];
  /** The table's columns that show, in order; the narrow list has its own layout. */
  columns: readonly TermColumnId[];
  /** How the term is written: in Hebrew or Greek, transliterated, or both. */
  script: WordScript;
  isDefinitionShown: boolean;
  isCursor: boolean;
  onClick: () => void;
  /** Keeps the term open: a double-click's two clicks would toggle it open and closed again. */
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

/**
 * The selected table row: the row's tint, and a primary bar on each side drawn as an inset shadow
 * of its first and last cells. A table row takes no pseudo-element bar without its cells moving.
 */
const SELECTED_TABLE_ROW_CLASS_NAME = `${CARD_SELECTION_CLASS_NAME} tw:[&>td:first-child]:shadow-[inset_3px_0_0_var(--primary)] tw:[&>td:last-child]:shadow-[inset_-3px_0_0_var(--primary)] tw:rtl:[&>td:first-child]:shadow-[inset_-3px_0_0_var(--primary)] tw:rtl:[&>td:last-child]:shadow-[inset_3px_0_0_var(--primary)]`;

/** What the editor bar's Comments and Edit do: the tab's own, kept current on every render. */
type TermActionHandlers = {
  onComments: (term: BiblicalTerm) => void;
  onEdit: (termId: string, addedRendering?: string) => void;
};

/**
 * Add rendering, Edit (a primary button) and Comments for the open term, in the editor's bar: Add
 * rendering takes the words selected in a verse of the occurrences or of the project text, and the
 * comments icon is filled in the primary colour while the term has comments. The bar fits their
 * labels Edit's first, then Add rendering's, then Comments' (its `WrappingMatchStepsBar`). The bar
 * keeps the element it was given, so the buttons read the term's comments and the tab's handlers
 * when they render and are clicked.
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
  // Comments in this sketch are on Genesis 1 only.
  const hasComments = isGenesisTerm(term);
  const commentCount = hasComments
    ? threadsOnVerse(commentSummaries, COMBINED_CHAPTER, term.verses[0]).length
    : 0;
  const commentLabel = commentCount
    ? fill(STRINGS.comments, { count: commentCount })
    : STRINGS.addComment;
  const comments = (
    <span className="tw:shrink-0" title={hasComments ? undefined : STRINGS.commentsOnlyGenesis}>
      <Button
        variant="outline"
        size="sm"
        className="tw:h-7 tw:shrink-0"
        aria-label={commentLabel}
        title={hasComments ? commentLabel : undefined}
        disabled={!hasComments}
        onClick={() => handlersRef.current?.onComments(term)}
      >
        {commentCount ? (
          <MessageSquare className="tw:fill-primary tw:text-primary" />
        ) : (
          <MessageSquare />
        )}
        <span className={WRAPPING_BAR_ACTION_LABEL_CLASS_NAME}>{commentLabel}</span>
      </Button>
    </span>
  );
  return (
    <>
      <AddRenderingButton
        termId={term.id}
        onAddRendering={(text) => handlersRef.current?.onEdit(term.id, text)}
        labelClassName={WRAPPING_BAR_SECOND_ACTION_LABEL_CLASS_NAME}
      />
      {/* Edit is the bar's primary action. */}
      <Button
        variant="default"
        size="sm"
        className="tw:h-7 tw:shrink-0"
        title={STRINGS.editRenderingsTooltip}
        aria-label={STRINGS.edit}
        onClick={() => handlersRef.current?.onEdit(term.id)}
      >
        <Pencil />
        <span className={WRAPPING_BAR_FIRST_ACTION_LABEL_CLASS_NAME}>{STRINGS.edit}</span>
      </Button>
      {comments}
    </>
  );
}

/** The term as the list shows it: its lemma, its transliteration, or both, as View asks. */
function TermName({
  term,
  script,
  className,
}: {
  term: BiblicalTerm;
  script: WordScript;
  className?: string;
}) {
  const transliteration = <span className="tw:italic">{term.transliteration}</span>;
  if (script === 'transliteration') return <span className={className}>{transliteration}</span>;
  const lemma = (
    <span lang={termScript(term).lang} dir={termScript(term).dir}>
      {term.lemma}
    </span>
  );
  if (script === 'original') return <span className={className}>{lemma}</span>;
  return (
    <span className={`tw:inline-flex tw:items-baseline tw:gap-1.5 ${className ?? ''}`}>
      {lemma}
      {transliteration}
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

/** The comparative texts as the project and resource picker lists them, by short name. */
const COMPARATIVE_ITEMS: UnifiedItem[] = COMPARATIVE_TEXTS.map((text) => ({
  id: text.shortName,
  shortName: text.shortName,
  fullName: text.fullName,
  language: text.language,
  type: text.type === 'Project' ? 'Project' : 'ScriptureResource',
  status: text.type === 'Project' ? 'installedProject' : 'installedResource',
}));

/**
 * The comparative texts, picked straight from the project and resource picker: each one picked adds
 * its "Renderings <short name>" column, in the order picked.
 */
function ComparativeTextsPicker({
  chosen,
  onChoose,
}: {
  chosen: readonly string[];
  onChoose: (shortNames: readonly string[]) => void;
}) {
  return (
    // The trigger keeps the width "No comparative texts" gives it, set by an invisible copy of that
    // label and the chevron, and chosen names too long for it end in an ellipsis.
    <div className="tw:relative tw:shrink-0">
      <span
        aria-hidden
        className="tw:invisible tw:flex tw:h-6 tw:items-center tw:px-1 tw:text-xs tw:font-medium tw:whitespace-nowrap"
      >
        {STRINGS.noComparative}
        <ChevronsUpDown className="tw:ms-2 tw:size-4" />
      </span>
      <div className="tw:absolute tw:inset-0 tw:flex">
        <UnifiedProjectPicker
          items={COMPARATIVE_ITEMS}
          kind="resources"
          isUngrouped
          selectedIds={chosen}
          onChangeSelectedIds={onChoose}
          // One plain label, so names too long for the trigger end in an ellipsis; the trigger's
          // accessible name and tooltip keep the full list.
          multiTriggerLabel={chosen.length > 0 ? chosen.join(', ') : undefined}
          placeholder={STRINGS.noComparative}
          searchPlaceholder={STRINGS.searchComparative}
          hasViewOptions={false}
          buttonVariant="ghost"
          buttonClassName="tw:h-6 tw:min-w-0 tw:px-1 tw:text-xs tw:font-medium"
        />
      </div>
    </div>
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
  counts,
  comparativeTexts,
  script,
  isDefinitionShown,
  isCursor,
  onClick,
  onDoubleClick,
}: Omit<RowProps, 'columns'>) {
  const selection = rowSelection(useCardSelection(BIBLICAL_TERMS_OWNER, term.id), isSelected);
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
        cardSelectionClassName(selection, 'row') || 'tw:hover:bg-muted/50'
      } ${isCursor ? CURSOR_RING : ''}`}
    >
      <span
        data-found-end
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
          script={script}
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
  counts,
  comparativeTexts,
  columns,
  script,
  isDefinitionShown,
  isCursor,
  onClick,
  onDoubleClick,
}: RowProps) {
  const selection = rowSelection(useCardSelection(BIBLICAL_TERMS_OWNER, term.id), isSelected);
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
      // Kept clear of the sticky heading when stepping scrolls the row into view.
      className={`tw:cursor-default tw:scroll-mt-8 tw:border-b ${
        (selection === 'active' ? SELECTED_TABLE_ROW_CLASS_NAME : '') ||
        cardSelectionClassName(selection, 'row') ||
        (isMissing ? 'tw:bg-destructive/5 tw:hover:bg-muted/50' : 'tw:hover:bg-muted/50')
      } ${isCursor ? CURSOR_RING : ''}`}
    >
      {columns.map((column) => {
        switch (column) {
          case 'found':
            return (
              <TableCell key={column} className="tw:w-[1%] tw:px-2 tw:py-1 tw:text-center">
                {found}
              </TableCell>
            );
          case 'count':
            return (
              // The found count, as the narrow list shows it beside its mark.
              <TableCell
                key={column}
                data-found-end
                title={fill(STRINGS.foundTooltip, counts)}
                className={`tw:w-[1%] tw:px-2 tw:py-1 tw:text-end tw:text-xs tw:whitespace-nowrap tw:tabular-nums ${
                  isMissing ? 'tw:text-destructive' : 'tw:text-muted-foreground'
                }`}
              >
                {isMissing ? <b className="tw:font-semibold">{counts.ok}</b> : counts.ok}/
                {counts.all}
              </TableCell>
            );
          case 'term':
            return (
              <TableCell key={column} className="tw:px-2 tw:py-1">
                <TermName
                  term={term}
                  script={script}
                  className="tw:text-[14.5px] tw:font-semibold tw:whitespace-nowrap"
                />
              </TableCell>
            );
          case 'renderings':
            return (
              <TableCell key={column} className="tw:px-2 tw:py-1 tw:whitespace-pre">
                {renderings.length ? (
                  <span className={isGuessed ? 'tw:text-muted-foreground tw:italic' : ''}>
                    {renderings.join('    ')}
                  </span>
                ) : (
                  <span className="tw:text-xs tw:text-muted-foreground">
                    {STRINGS.noRenderingsYet}
                  </span>
                )}
              </TableCell>
            );
          case 'gloss':
            return (
              <TableCell key={column} className="tw:px-2 tw:py-1">
                {term.gloss}
                {isDefinitionShown && (
                  <div className="tw:text-xs tw:text-muted-foreground">{term.definition}</div>
                )}
              </TableCell>
            );
          case 'definition':
            return (
              <TableCell key={column} className="tw:min-w-48 tw:px-2 tw:py-1 tw:text-xs">
                {term.definition}
              </TableCell>
            );
          default: {
            const text = comparativeTexts.find(
              (each) => column === `comparative:${each.shortName}`,
            );
            return (
              <TableCell key={column} className="tw:px-2 tw:py-1 tw:text-muted-foreground">
                {text ? comparativeRenderings(text, term.id) : termExtra(term, column)}
              </TableCell>
            );
          }
        }
      })}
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
  const { location, focus, takeover, highlight, showHighlight, showProjectText } =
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
  // No term is selected until the user picks one.
  const [cursorId, setCursorId] = useState<string | undefined>(undefined);
  const [editTermId, setEditTermId] = useState<string | undefined>(undefined);
  // A rendering Add rendering took from the occurrences, added in Edit renderings but not saved.
  const [addedRendering, setAddedRendering] = useState<string | undefined>(undefined);
  // The verse an occurrence's Add rendering opened Edit renderings with, to mark the rendering in.
  const [verseToMark, setVerseToMark] = useState<VerseToMark | undefined>(undefined);
  const openEditRenderings = (termId: string, added?: string, verse?: VerseToMark) => {
    setAddedRendering(added);
    setVerseToMark(verse);
    setEditTermId(termId);
  };
  const addVerseRendering = (termId: string, verse: VerseToMark) =>
    openEditRenderings(termId, undefined, verse);
  const termActionsRef = useRef<TermActionHandlers | undefined>(undefined);
  const [occurrenceFilter, setOccurrenceFilter] = useState<OccurrenceFilter>('all');
  // The occurrences' chapter or All books, as the occurrences panel's header toggles it.
  const [occurrenceScope, setOccurrenceScope] = useState<OccurrenceScope>('chapter');
  // In the text only: the occurrences are only highlighted in the project text, never listed
  // beside it; the full view still lists them. Drill down: the tab lists them over its terms list.
  const occurrencesPlace = useOccurrencesPlace();
  const isInTextOnly = occurrencesPlace === 'textOnly';
  const isDrillDown = occurrencesPlace === 'drillDown';
  // Drawer: the same occurrences in a drawer over the list, leaving its found column showing.
  const isDrawer = occurrencesPlace === 'drawer';
  // Only the full view may list more than the chapter: the tab drops its scope.
  const isScopeExpandedOnly = useIsWiderScopeExpandedOnly();
  const isOverList = isDrillDown || isDrawer;
  // The drawer's occurrences come from the place its own scope dropdown says, the terms list's
  // scope in the other modes: the verse, chapter, book or every book.
  const [drawerRange, setDrawerRange] = useState<RangeId>('chapter');
  const [isFullScreen, setIsFullScreen] = useState(false);
  const isAcrossBooks = isDrawer
    ? drawerRange === 'book' || drawerRange === 'allBooks'
    : occurrenceScope === 'all';
  /** A lemma's terms whose occurrences show across books: every book's, or the editor's book's. */
  const acrossTermsOf = (term: BiblicalTerm) =>
    termCounterparts(term).filter(
      (each) => !isDrawer || drawerRange !== 'book' || termChapter(each).book === location.book,
    );
  // With the drawer's Current verse, only the current verse's occurrences show.
  const verseOnly = isDrawer && drawerRange === 'verse' ? location.verse : undefined;
  // Whether the occurrences panel is expanded over the project text, with whole verses.
  const [isOccurrencesExpanded, setIsOccurrencesExpanded] = useState(false);
  // The filters, with every filter before them to step back through.
  const {
    filter: filters,
    apply: applyFilters,
    stepBack: stepBackFilters,
    closeRow: closeFilterRow,
    canGoBack,
  } = useFilterHistory(FIRST_FILTERS, sameFilters);
  // The listed terms and their draft: the editor's chapter's, or with Current book the book's. With
  // the drawer, the tab lists the chapter's alone and its scope is the drawer's; so it does where
  // only the full view has a scope. The full view keeps the list's scope.
  const listRange: RangeId =
    (isDrawer || isScopeExpandedOnly) && !isFullScreen ? 'chapter' : filters.range;
  const editorChapter = { book: location.book, chapter: location.chapter };
  // Current book lists the book's terms: those of its chapter 1, the only one with sample data.
  const isBookRange = listRange === 'book';
  const bookTerms = termsInBook(location.book);
  const listChapter = isBookRange && bookTerms[0] ? termChapter(bookTerms[0]) : editorChapter;
  // All books lists every book's terms, one per lemma; a term's occurrences are its lemma's in every
  // book, in canonical order.
  const isAllBooks = listRange === 'allBooks';
  // Missing renderings lists the terms missing some: their occurrences toggle All | Missing.
  const isMissingListed = filters.terms === 'missing';
  const shownOccurrences: OccurrenceFilter = isMissingListed ? occurrenceFilter : 'all';
  let chapterTerms = termsInChapter(location.book, location.chapter);
  if (isBookRange) chapterTerms = bookTerms;
  if (isAllBooks) chapterTerms = termsInAllBooks();
  const verses = useDraftVerses(listChapter.book, listChapter.chapter);
  const draftOf = useDraftedVersesOf();
  const [findBy, setFindBy] = useState<FindById>('gloss');
  const [comparativeNames, setComparativeNames] = useState<readonly string[]>([]);
  const [isComparativeOpen, setIsComparativeOpen] = useState(false);
  // The full view's columns, as Select columns sets them; the tab's table keeps the usual ones.
  const [termColumns, setTermColumns] = useState<readonly TermColumn[]>(DEFAULT_TERM_COLUMNS);
  const [isSelectColumnsOpen, setIsSelectColumnsOpen] = useState(false);
  const [script, setScript] = useState<WordScript>('original');
  // Shared by the table's headings and the narrow list's sort menu.
  const [sort, setSort] = useState<TermSort>(undefined);
  const [isDefinitionShown, setIsDefinitionShown] = useState(false);
  const interfaceMode = useInterfaceMode();
  const commentSummaries = useCommentSummaries();

  const current = focus ?? takeover ?? highlight;
  const activeTermId = current?.owner === BIBLICAL_TERMS_OWNER ? current.cardId : undefined;
  // The term whose occurrences the project text highlights; the editor lists them beside the text.
  const highlightedTermId =
    highlight?.owner === BIBLICAL_TERMS_OWNER ? highlight.cardId : undefined;
  // Drilling down (or in the drawer), the highlighted term's occurrences cover the tab's terms list
  // until Back to term list (or ✕); another term highlighted (chosen, or stepped to) shows them again.
  const [isBackAtTerms, setIsBackAtTerms] = useState(false);
  useEffect(() => setIsBackAtTerms(false), [highlightedTermId]);
  const isDrilledDown = isOverList && !!highlightedTermId && !isBackAtTerms;

  const comparativeTexts = comparativeNames
    .map((name) => COMPARATIVE_TEXTS.find((text) => text.shortName === name))
    .filter((text): text is ComparativeText => !!text);
  /** The columns, with the comparative texts now chosen, and those that show in order. */
  const columnsWithTexts = (columns: readonly TermColumn[]) =>
    withComparativeColumns(columns, comparativeNames);
  const shownColumns = (columns: readonly TermColumn[]) =>
    columnsWithTexts(columns)
      .filter((column) => column.isShown)
      .map((column) => column.id);

  const search = filters.search.trim().toLowerCase();
  /** A term's found counts: in its chapter, or with All books summed over every book's. */
  const countsOf = (term: BiblicalTerm) =>
    sumOfTermCounts(snap, isAllBooks ? termCounterparts(term) : [term], draftOf);
  const passesTermsFilter = (term: BiblicalTerm) => {
    const counts = countsOf(term);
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
    listRange !== 'verse' || term.verses.includes(location.verse);
  // The term whose occurrences show stays listed, so a deny or an added rendering that takes it out
  // of the filter doesn't lose the user's place.
  const filteredTerms = chapterTerms.filter(
    (term) =>
      term.id === activeTermId ||
      (passesTermsFilter(term) &&
        passesRange(term) &&
        (!search || includes(findText(term, snap, findBy).toLowerCase(), search))),
  );
  /**
   * A term's value for the sort: its name as shown, its gloss, its share found, or how many
   * occurrences it has (those found breaking ties).
   */
  const sortValue = (term: BiblicalTerm, key: NonNullable<TermSort>['key']): string | number => {
    if (key === 'term') return script === 'transliteration' ? term.transliteration : term.lemma;
    if (key === 'gloss') return term.gloss;
    const counts = countsOf(term);
    if (key === 'count') return counts.all + counts.ok / (counts.all + 1);
    return counts.all ? counts.ok / counts.all : 1;
  };
  const shown = sort
    ? [...filteredTerms].sort((a, b) => {
        const first = sortValue(a, sort.key);
        const second = sortValue(b, sort.key);
        const order =
          typeof first === 'number' && typeof second === 'number'
            ? first - second
            : String(first).localeCompare(String(second));
        return sort.isDescending ? -order : order;
      })
    : filteredTerms;
  const cursorTermId = shown.some((term) => term.id === cursorId) ? cursorId : undefined;
  const cursorTerm = chapterTerms.find((term) => term.id === cursorTermId);
  // The highlighted term's chapter and draft, for its occurrences.
  const highlightedTerm = highlightedTermId ? findTerm(highlightedTermId) : undefined;
  const highlightedChapter = highlightedTerm ? termChapter(highlightedTerm) : location;
  const highlightedVerses = useDraftVerses(highlightedChapter.book, highlightedChapter.chapter);
  /** A term's chapter's draft: the listed terms', or the highlighted term's. */
  const versesOf = (term: BiblicalTerm) =>
    term.id === highlightedTermId ? highlightedVerses : verses;
  /**
   * The chapter a term's occurrences show in: the editor's, or with Current book the term's own
   * chapter while it is in the editor's book. A term that is not in that chapter shows none.
   */
  const targetChapter = (term: BiblicalTerm) =>
    isBookRange && termChapter(term).book === location.book ? termChapter(term) : editorChapter;

  /**
   * Highlights a term's occurrences (those All or Missing keeps) in the project text, under a bar
   * with the term, Comments, Edit and Previous and Next occurrence, and lists them beside the text.
   * `selectedMatch` keeps an occurrence selected, as when the occurrences change while the term
   * shows.
   */
  const openTerm = (termId: string, selectedMatch?: number, keepsEditorPlace = false): void => {
    const term = findTerm(termId);
    const target = term ? targetChapter(term) : editorChapter;
    /** A term's occurrences as matches; with All books each names its chapter. */
    const matchesOf = (each: BiblicalTerm) => {
      const { book, chapter } = termChapter(each);
      const termVerses = isAcrossBooks ? draftOf(book, chapter) : versesOf(each);
      return filteredOccurrences(snap, each, termVerses, shownOccurrences).map((occurrence) => ({
        verse: occurrence.verse,
        ...(isAcrossBooks && { book, chapter }),
        ...(occurrence.start !== undefined &&
          occurrence.end !== undefined && {
            text: (termVerses[occurrence.verse - 1] ?? '').slice(occurrence.start, occurrence.end),
            start: occurrence.start,
          }),
      }));
    };
    let matches: HighlightMatch[] = [];
    if (term && isAcrossBooks) matches = acrossTermsOf(term).flatMap(matchesOf);
    else if (term && isSameChapter(termChapter(term), target)) matches = matchesOf(term);
    if (verseOnly !== undefined) matches = matches.filter((match) => match.verse === verseOnly);
    showHighlight({
      owner: BIBLICAL_TERMS_OWNER,
      cardId: termId,
      matches,
      // Genesis 1 is the editor's default chapter for a highlight; All books names each match's.
      ...(isAcrossBooks || isSameChapter(target, { book: COMBINED_BOOK, chapter: COMBINED_CHAPTER })
        ? {}
        : target),
      keepsEditorPlace,
      selectedMatch:
        selectedMatch !== undefined && selectedMatch < matches.length ? selectedMatch : undefined,
      title: (
        <span className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-x-1.5">
          <span className="tw:font-normal">{STRINGS.barTitle}</span>
          <TermTitle termId={termId} />
        </span>
      ),
      actions: <TermActions termId={termId} handlersRef={termActionsRef} />,
      areActionsWrapped: true,
      openTab: { tabId: 'combined-biblical-terms-tab', label: 'Biblical terms' },
      // As the Dictionary's: the text reads normally until an occurrence is selected.
      isUndimmedUntilSelected: true,
      stepsThroughMatches: true,
      areMatchesClickable: isInTextOnly || isOverList,
    });
  };

  /**
   * The term before or after the selected one in the list, selected and opened; with none selected,
   * the first (↓) or the last (↑).
   */
  const cursorIndex = shown.findIndex((term) => term.id === cursorTermId);
  const termAfter = (by: 1 | -1) => {
    const index = steppedIndex(cursorIndex, by, shown.length);
    return index === undefined ? undefined : shown[index];
  };
  const stepTerm = (by: 1 | -1) => {
    const term = termAfter(by);
    if (!term) return;
    setCursorId(term.id);
    openTerm(term.id);
    listRef.current
      ?.querySelector(`[data-term-id="${term.id}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  };
  /** The full view's term steps: they move its selected term, whose occurrences show below. */
  const stepFullScreenTerm = (by: 1 | -1) => {
    const term = termAfter(by);
    if (!term) return;
    setCursorId(term.id);
    fullScreenListRef.current
      ?.querySelector(`[data-term-id="${term.id}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  };
  // Alt+↓ and Alt+↑ step the terms, as the term steps do; the bar's buttons step the occurrences.
  useListStepper('combined-biblical-terms-tab', () => listRef.current, stepTerm);
  const termSteps = [
    {
      by: -1 as const,
      label: STRINGS.previousTerm,
      disabledReason: STRINGS.firstTerm,
      icon: <ArrowUp />,
    },
    {
      by: 1 as const,
      label: STRINGS.nextTerm,
      disabledReason: STRINGS.lastTerm,
      icon: <ArrowDown />,
    },
  ];

  // An added rendering, a deny or an edited verse changes the occurrences, as does the drawer's
  // Current verse as the editor moves, and the occurrences option whether they are clickable in the
  // text: the highlight follows.
  const occurrenceKey = highlightedTerm
    ? JSON.stringify(
        (isAcrossBooks ? acrossTermsOf(highlightedTerm) : [highlightedTerm]).map((each) =>
          termOccurrences(snap, each, draftOf(termChapter(each).book, termChapter(each).chapter)),
        ),
      ) +
      occurrencesPlace +
      String(verseOnly)
    : '';
  useEffect(() => {
    if (highlightedTermId) openTerm(highlightedTermId, highlight?.selectedMatch);
    // Only a change in the occurrences calls for it; `openTerm` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occurrenceKey]);
  // The All books range lists every book's terms, so its occurrences are every book's too; the
  // other ranges show the chapter's until the header's toggle says All.
  const shownRange = useRef(filters.range);
  useEffect(() => {
    const wasAllBooks = shownRange.current === 'allBooks';
    shownRange.current = filters.range;
    if (filters.range === 'allBooks') setOccurrenceScope('all');
    else if (wasAllBooks) setOccurrenceScope('chapter');
  }, [filters.range]);
  // Moving to another chapter or book, or changing the range, shows the open term's occurrences in
  // the chapter they now belong to: the same lemma's term there if it has one, else the term with
  // none, so the list shows an empty state rather than another chapter's rows. Across all books
  // the occurrences are the lemma's in every book wherever the editor moves, under the listed term
  // (with the All books range, the lemma's first).
  const highlightTarget = highlightedTerm ? targetChapter(highlightedTerm) : undefined;
  let highlightTargetKey = highlightTarget
    ? `${highlightTarget.book} ${highlightTarget.chapter}`
    : '';
  if (isAcrossBooks)
    highlightTargetKey = `allBooks ${listRange} ${isDrawer ? `${drawerRange} ${location.book}` : ''}`;
  const wasAcrossBooks = useRef(isAcrossBooks);
  useEffect(() => {
    const isLeavingAllBooks = wasAcrossBooks.current && !isAcrossBooks;
    wasAcrossBooks.current = isAcrossBooks;
    if (!highlightedTerm || !highlight) return;
    if (isAcrossBooks) {
      const listed = isAllBooks ? termCounterparts(highlightedTerm)[0] : highlightedTerm;
      setCursorId(listed.id);
      openTerm(listed.id, undefined, true);
      return;
    }
    if (!highlightTarget) return;
    const shownIn = {
      book: highlight.book ?? COMBINED_BOOK,
      chapter: highlight.chapter ?? COMBINED_CHAPTER,
    };
    if (!isLeavingAllBooks && isSameChapter(shownIn, highlightTarget)) return;
    const counterpart = isSameChapter(termChapter(highlightedTerm), highlightTarget)
      ? highlightedTerm
      : chapterTerms.find((term) => term.lemma === highlightedTerm.lemma);
    const next = counterpart ?? highlightedTerm;
    setCursorId(next.id);
    openTerm(next.id, undefined, true);
    // Only a change of the chapter the term belongs in calls for it; `openTerm` is new on every
    // render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightTargetKey]);
  // All or Missing changes which occurrences are matches: the highlight follows, from none selected.
  const shownFilter = useRef(shownOccurrences);
  useEffect(() => {
    if (shownFilter.current === shownOccurrences) return;
    shownFilter.current = shownOccurrences;
    if (highlightedTermId) openTerm(highlightedTermId);
    // Only a change of filter calls for it; `openTerm` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownOccurrences]);
  // Closing the occurrences collapses them, so they open again beside the text.
  useEffect(() => {
    if (!highlightedTermId) setIsOccurrencesExpanded(false);
  }, [highlightedTermId]);

  const toggleTerm = (termId: string) => {
    setCursorId(termId);
    // Drilling down or in the drawer, choosing the term always shows its occurrences.
    if (isOverList) {
      setIsBackAtTerms(false);
      if (activeTermId !== termId) openTerm(termId);
    } else if (activeTermId === termId) showProjectText();
    else openTerm(termId);
  };

  /** The terms list again, from the drilled-down occurrences, with the term still selected. */
  const backToTerms = () => {
    setIsBackAtTerms(true);
    requestAnimationFrame(() => {
      const row = cursorId ? document.getElementById(`biblical-terms-row-${cursorId}`) : undefined;
      row?.scrollIntoView({ block: 'nearest' });
      listRef.current?.focus({ preventScroll: true });
    });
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
    // Comments in this sketch are on Genesis 1 only.
    if (!isGenesisTerm(term)) return;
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
    counts: countsOf(term),
    comparativeTexts,
    columns: shownColumns(isInFullScreen ? termColumns : DEFAULT_TERM_COLUMNS),
    script,
    isDefinitionShown,
    isCursor: term.id === cursorTermId,
    onClick: () => (isInFullScreen ? setCursorId(term.id) : toggleTerm(term.id)),
    // A double-click's two clicks toggle the term open and closed again; it leaves the term open.
    // Edit renderings is in the bar and the ⋮ menu, not on a double-click.
    onDoubleClick: () => {
      setCursorId(term.id);
      if (!isInFullScreen) openTerm(term.id);
    },
  });

  const rangeLabel = RANGES.find((range) => range.id === listRange)?.label ?? '';
  const termsLabel = TERMS_FILTERS.find((filter) => filter.id === filters.terms)?.label ?? '';
  const findByLabel = FIND_BY.find((option) => option.id === findBy)?.label ?? '';
  let reference = `${location.book} ${location.chapter}`;
  if (isAllBooks) reference = STRINGS.allBooksReference;
  if (listRange === 'verse') reference = `${location.book} ${location.chapter}:${location.verse}`;
  if (isBookRange) reference = location.book;

  const notInSketchItem = (label: string) => (
    <WithReason reason={STRINGS.notInSketch}>
      <DropdownMenuItem disabled>{label}</DropdownMenuItem>
    </WithReason>
  );

  /** The caption, the terms and the status line: in the tab, or always as a table in full screen. */
  /** Which Biblical terms list is used: the ⋮ menu's choice, and the full view's dropdown. */
  const listChoices = (
    <>
      {LISTS.map((list) => (
        <FilterChoice
          key={list.id}
          isChecked={list.id === LISTS[0].id}
          disabledReason={list.disabledReason}
          onSelect={() => {}}
        >
          {list.label}
        </FilterChoice>
      ))}
      <DropdownMenuSeparator />
      <WithReason reason={STRINGS.notInSketch}>
        <DropdownMenuItem disabled>{STRINGS.openList}</DropdownMenuItem>
      </WithReason>
    </>
  );

  const sortColumn = SORT_COLUMNS.find((column) => column.key === sort?.key);
  const sortLabel =
    sort && sortColumn
      ? fill(STRINGS.sortColumnOrder, {
          column: sortColumn.label,
          order: sort.isDescending ? sortColumn.descending : sortColumn.ascending,
        })
      : STRINGS.sortListOrder;
  // The trigger always reads "Sort"; its name and tooltip say the sort in use.
  const sortName =
    sort && sortColumn ? fill(STRINGS.sort, { sort: sortLabel }) : STRINGS.sortButton;

  /** The selected term's occurrences, the scope toggle and actions with them. */
  const occurrencesScope = (
    <ChapterScopeToggle
      chapter={highlightTarget ?? editorChapter}
      value={occurrenceScope}
      onChange={setOccurrenceScope}
    />
  );
  /** The drawer's scope: the terms list's scope dropdown, for the occurrences alone. */
  const drawerScope = (
    <FilterDropdown
      filter={{
        name: STRINGS.rangeFilter,
        value: RANGES.find((range) => range.id === drawerRange)?.label ?? '',
        choices: RANGES.map((range) => (
          <FilterChoice
            key={range.id}
            isChecked={drawerRange === range.id}
            disabledReason={range.disabledReason}
            onSelect={() => setDrawerRange(range.id)}
          >
            {range.label}
          </FilterChoice>
        )),
      }}
    />
  );
  const occurrencesActions = (termId: string) =>
    isMissingListed || snap.guessedTermIds.includes(termId) ? (
      <>
        {isMissingListed && (
          <OccurrenceFilterToggle value={occurrenceFilter} onChange={setOccurrenceFilter} />
        )}
        <OccurrencesActions termId={termId} />
      </>
    ) : undefined;

  const renderTerms = (isInFullScreen: boolean) => {
    const asTable = isInFullScreen || isWide;
    const idPrefix = isInFullScreen ? 'biblical-terms-full-screen-row-' : 'biblical-terms-row-';
    return (
      <div className="tw:flex tw:h-full tw:min-h-0 tw:flex-col tw:bg-background tw:font-sans tw:text-sm tw:text-foreground">
        <ToolFilterBar
          filter={{
            name: STRINGS.termsFilter,
            value: termsLabel,
            choices: (
              <>
                {TERMS_FILTERS.map((filter) => (
                  <FilterChoice
                    key={filter.id}
                    isChecked={filters.terms === filter.id}
                    onSelect={() => applyFilters({ terms: filter.id })}
                  >
                    {filter.label}
                  </FilterChoice>
                ))}
                {/* The full view has the list in a dropdown of its own, beside its title. */}
                {!isInFullScreen && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                        <ListTree className="tw:size-4" />
                        {STRINGS.listFilter}
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent collisionPadding={8}>
                        {listChoices}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </>
                )}
              </>
            ),
            isTall: true,
          }}
          // With the drawer, the tab's list is always the chapter's: the scope is in the drawer. Where
          // only the full view has a wider scope, the tab has none.
          scope={
            (isDrawer || isScopeExpandedOnly) && !isInFullScreen
              ? undefined
              : {
                  name: STRINGS.rangeFilter,
                  value: rangeLabel,
                  choices: RANGES.map((range) => (
                    <FilterChoice
                      key={range.id}
                      isChecked={filters.range === range.id}
                      disabledReason={range.disabledReason}
                      onSelect={() => applyFilters({ range: range.id })}
                    >
                      {range.label}
                    </FilterChoice>
                  )),
                }
          }
          search={filters.search}
          searchLabel={fill(STRINGS.find, { what: findByLabel })}
          onSearch={(value) => applyFilters({ search: value })}
          // Previous and Next term: select the term; the tab also highlights its occurrences.
          steps={termSteps.map((step) => ({
            label: step.label,
            icon: step.icon,
            isDisabled: !termAfter(step.by),
            disabledReason: step.disabledReason,
            onClick: () => (isInFullScreen ? stepFullScreenTerm(step.by) : stepTerm(step.by)),
            shortcut: LIST_STEP_SHORTCUTS[step.by === 1 ? 'next' : 'previous'],
          }))}
          viewOptionsLabel={STRINGS.viewOptions}
          // Keep the words selected in the occurrences for Add rendering: a mouse-down on the
          // button would otherwise clear them first.
          keepsSelectionOnViewOptions
          // One row at any width: the up and down hide first, then the dropdowns truncate.
          isOneRow
          // Simple's tab opens the same view in a dialog below the title bar; so does Power's where
          // only that view has a wider scope.
          expand={
            !isInFullScreen && (interfaceMode === 'simple' || isScopeExpandedOnly)
              ? { label: STRINGS.expand, onClick: () => setIsFullScreen(true) }
              : undefined
          }
          viewOptions={
            <>
              <EditFlyout>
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
              </EditFlyout>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{STRINGS.view}</DropdownMenuLabel>
              {!isInFullScreen && (
                <DropdownMenuItem onSelect={() => setIsFullScreen(true)}>
                  <Maximize2 className="tw:size-4" />
                  {STRINGS.fullScreen}
                </DropdownMenuItem>
              )}
              {!isInFullScreen && (
                <DropdownMenuItem onSelect={() => setIsComparativeOpen(true)}>
                  {STRINGS.comparativeTexts}
                </DropdownMenuItem>
              )}
              {notInSketchItem(STRINGS.glossLanguage)}
              {isInFullScreen && (
                <DropdownMenuItem onSelect={() => setIsSelectColumnsOpen(true)}>
                  <Columns3 className="tw:size-4" />
                  {STRINGS.selectColumns}
                </DropdownMenuItem>
              )}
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
              <WordScriptToggle value={script} onChange={setScript} />
              <DropdownMenuCheckboxItem
                checked={isDefinitionShown}
                onCheckedChange={(checked) => setIsDefinitionShown(checked === true)}
              >
                {STRINGS.showDefinition}
              </DropdownMenuCheckboxItem>
              {notInSketchItem(STRINGS.showDomains)}
            </>
          }
          history={{ canGoBack, onBack: stepBackFilters, onCloseRow: closeFilterRow }}
          // The full view shows the comparative texts in use in its filter row.
          afterSearch={
            isInFullScreen && (
              <ComparativeTextsPicker chosen={comparativeNames} onChoose={setComparativeNames} />
            )
          }
        />
        {/* The list's part under the filters, which drilled-down occurrences cover in the tab. */}
        <div className="tw:relative tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
          {!asTable && shown.length > 0 && (
            <div className="tw:grid tw:shrink-0 tw:grid-cols-[52px_minmax(0,1fr)_auto] tw:border-b tw:py-1 tw:ps-3 tw:pe-1 tw:text-[11.5px] tw:leading-snug tw:font-semibold tw:text-muted-foreground">
              <span aria-hidden>{STRINGS.headFound}</span>
              <span aria-hidden>{STRINGS.headTermGloss}</span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  {/* Always "Sort", its name giving the sort in use; as tall as the terms filter above it. */}
                  <Button
                    variant="outline"
                    size="sm"
                    className="tw:col-start-3 tw:row-span-2 tw:row-start-1 tw:h-8 tw:max-w-40 tw:min-w-0 tw:self-center tw:px-2 tw:text-xs tw:font-medium tw:text-foreground"
                    aria-label={sortName}
                    title={sortName}
                  >
                    <span className="tw:truncate">{STRINGS.sortButton}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent collisionPadding={8} align="end">
                  <DropdownMenuLabel>{STRINGS.sortColumns}</DropdownMenuLabel>
                  {/* A column keeps the order already chosen; from the list's order it starts in
                      ascending order, as a heading's first click does in the table. */}
                  <DropdownMenuRadioGroup
                    value={sort?.key ?? LIST_ORDER}
                    onValueChange={(value) => {
                      const column = SORT_COLUMNS.find((each) => each.key === value);
                      setSort(
                        column && { key: column.key, isDescending: sort?.isDescending ?? false },
                      );
                    }}
                  >
                    <DropdownMenuRadioItem value={LIST_ORDER}>
                      {STRINGS.sortListOrder}
                    </DropdownMenuRadioItem>
                    {SORT_COLUMNS.map((column) => (
                      <DropdownMenuRadioItem
                        key={column.key}
                        value={column.key}
                        // The menu stays open, to show the column's orders below.
                        onSelect={(event) => event.preventDefault()}
                      >
                        {column.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                  {sort && sortColumn && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>{STRINGS.sortOrder}</DropdownMenuLabel>
                      <DropdownMenuRadioGroup
                        value={sort.isDescending ? 'descending' : 'ascending'}
                        onValueChange={(value) =>
                          setSort({ key: sort.key, isDescending: value === 'descending' })
                        }
                      >
                        <DropdownMenuRadioItem value="ascending">
                          {sortColumn.ascending}
                        </DropdownMenuRadioItem>
                        <DropdownMenuRadioItem value="descending">
                          {sortColumn.descending}
                        </DropdownMenuRadioItem>
                      </DropdownMenuRadioGroup>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              <span aria-hidden className="tw:col-start-2">
                {STRINGS.headRenderings}
              </span>
            </div>
          )}
          {shown.length === 0 && (
            <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:items-center tw:gap-2 tw:p-6 tw:text-center tw:text-muted-foreground">
              <p>{STRINGS.noMatches}</p>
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
                aria-activedescendant={cursorTermId && `${idPrefix}${cursorTermId}`}
                onKeyDown={(event) => handleKeyDown(event, isInFullScreen)}
                className="tw:group/terms"
              >
                <TableHeader className="tw:sticky tw:top-0 tw:z-10 tw:bg-background">
                  <tr className="tw:border-b">
                    {shownColumns(isInFullScreen ? termColumns : DEFAULT_TERM_COLUMNS).map(
                      (column) => {
                        const label = termColumnLabel(column);
                        // The found marker's column is narrow, its heading named for screen readers.
                        if (column === 'found')
                          return (
                            <SortableHead
                              key={column}
                              label={label}
                              column="found"
                              sort={sort}
                              onSort={setSort}
                              isLabelHidden
                            />
                          );
                        if (column === 'count')
                          return (
                            <SortableHead
                              key={column}
                              label={label}
                              column="count"
                              sort={sort}
                              onSort={setSort}
                              isNarrow
                            />
                          );
                        if (column === 'term' || column === 'gloss')
                          return (
                            <SortableHead
                              key={column}
                              label={label}
                              column={column}
                              sort={sort}
                              onSort={setSort}
                            />
                          );
                        return (
                          <TableHead
                            key={column}
                            className="tw:h-8 tw:px-2 tw:text-muted-foreground"
                          >
                            {label}
                          </TableHead>
                        );
                      },
                    )}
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
              aria-activedescendant={cursorTermId && `${idPrefix}${cursorTermId}`}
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
              {shown.length < chapterTerms.length
                ? fill(STRINGS.filteredCount, { shown: shown.length, count: chapterTerms.length })
                : fill(STRINGS.termCount, { count: chapterTerms.length })}
            </span>
          </div>
          {!isInFullScreen && isDrilledDown && highlightedTermId && (
            <TermOccurrencesDrillDown
              termId={highlightedTermId}
              toolbar={
                <>
                  {isDrawer ? drawerScope : occurrencesScope}
                  {occurrencesActions(highlightedTermId)}
                </>
              }
              filter={shownOccurrences}
              isAllBooks={isAcrossBooks}
              bookOnly={isDrawer && drawerRange === 'book' ? location.book : undefined}
              verseOnly={verseOnly}
              onBack={backToTerms}
              onAddVerseRendering={addVerseRendering}
              isDrawer={isDrawer}
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div ref={rootRef} className="tw:h-full tw:min-h-0">
      {renderTerms(false)}
      {highlightedTermId && !isInTextOnly && !isOverList && (
        <HighlightPanel
          title={<OccurrencesHeading toggle={occurrencesScope} />}
          // All | Missing while the terms missing renderings are listed, and Approve guessed
          // renderings while the term has guesses; with neither, no actions row.
          actions={occurrencesActions(highlightedTermId)}
          onClose={showProjectText}
          expansion={{
            isExpanded: isOccurrencesExpanded,
            onToggle: () => setIsOccurrencesExpanded((wasExpanded) => !wasExpanded),
            expandLabel: STRINGS.expandOccurrences,
            collapseLabel: STRINGS.collapseOccurrences,
          }}
        >
          <BiblicalTermOccurrences
            key={highlightedTermId}
            termId={highlightedTermId}
            filter={shownOccurrences}
            isAllBooks={isAcrossBooks}
            isWholeVerse={isOccurrencesExpanded}
            isReferenceBeside={isOccurrencesExpanded}
            onAddVerseRendering={addVerseRendering}
          />
        </HighlightPanel>
      )}
      <BiblicalTermsFullScreen
        isOpen={isFullScreen}
        onClose={() => setIsFullScreen(false)}
        termId={cursorTermId}
        termsTable={renderTerms(true)}
        listSelector={
          <FilterDropdown
            filter={{ name: STRINGS.listFilter, value: LISTS[0].label, choices: listChoices }}
          />
        }
        onOpenThread={(verse, threadId) =>
          requestComments({ kind: 'dialog', chapter: COMBINED_CHAPTER, verse, threadId })
        }
        onAddComment={() => cursorTerm && openTermComments(cursorTerm, true)}
        onEdit={() => cursorTermId && openEditRenderings(cursorTermId)}
        onAddRendering={(text) => cursorTermId && openEditRenderings(cursorTermId, text)}
        onAddVerseRendering={addVerseRendering}
        // The full view's own toggle, whatever the drawer's scope.
        isAllBooks={occurrenceScope === 'all'}
        // The full view lists the selected term's occurrences in its own chapter.
        scope={{
          chapter: cursorTerm ? termChapter(cursorTerm) : editorChapter,
          value: occurrenceScope,
          onChange: setOccurrenceScope,
        }}
      />
      <EditRenderingsDialog
        termId={editTermId}
        addedRendering={addedRendering}
        verseToMark={verseToMark}
        onClose={() => {
          setEditTermId(undefined);
          setAddedRendering(undefined);
          setVerseToMark(undefined);
        }}
      />
      <SelectColumnsDialog
        isOpen={isSelectColumnsOpen}
        columns={columnsWithTexts(termColumns)}
        onChange={setTermColumns}
        onClose={() => setIsSelectColumnsOpen(false)}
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
