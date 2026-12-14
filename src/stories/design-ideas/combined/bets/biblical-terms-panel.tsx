/**
 * The Biblical terms tab (Simple mode): toolbar, list chooser, the terms of the chapter and a
 * status line. In a narrow column each term takes two rows (term and gloss, then renderings); from
 * {@link WIDE_AT_PX} wide the list becomes the original sketch's one-line-per-term table. Clicking a
 * term shows its occurrences in the project editor's place; clicking it again goes back to the
 * text.
 */
import {
  Button,
  sonner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
} from 'platform-bible-react';
import {
  ChevronDown,
  CircleCheck,
  CircleX,
  Columns2,
  Flag,
  Funnel,
  Menu,
  MessageSquare,
  Pencil,
  Redo,
  Undo,
} from 'lucide-react';
import {
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  cardSelectionClassName,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import {
  BIBLICAL_TERMS,
  BIBLICAL_TERMS_OWNER,
  type BiblicalTerm,
  findRenderings,
  openVerseComments,
  termCounts,
  termsStore,
  type TermsSnapshot,
  useTermsStore,
} from './biblical-terms-data';
import {
  BiblicalTermOccurrences,
  OccurrencesActions,
  OccurrencesTitle,
} from './biblical-terms-occurrences';
import { EditRenderingsDialog } from './biblical-terms-edit-renderings';
import { useCommentSummaries } from '../combined-comments.store';

/** From this width (of the tab's own content) the terms show as a table. */
const WIDE_AT_PX = 560;

const STRINGS = {
  toolbar: 'Biblical terms toolbar',
  menu: 'Biblical terms menu',
  undo: 'Undo',
  redo: 'Redo',
  nothingToUndo: 'Nothing to undo yet',
  nothingToRedo: 'Nothing to redo',
  editRenderings: 'Edit renderings…',
  comparativeTexts: 'Comparative texts…',
  listName: 'Major Biblical Terms',
  listTooltip: 'Biblical terms list: Major Biblical Terms',
  filters: 'Filters',
  drawnOnly: '{what} works as in the original Biblical terms sketch; it isn’t redrawn here.',
  noteDraft: 'Rendering discussion: {gloss} ({lemma}): ',
  headFound: 'Found',
  headTermGloss: 'Term · Gloss',
  headRenderings: 'Renderings',
  headNote: 'Note',
  headTerm: 'Term',
  headCategory: 'Category',
  headGloss: 'Gloss',
  headCounts: 'Counts',
  terms: 'Biblical terms',
  noRenderingsYet: 'No renderings yet',
  guessed: 'Guessed',
  guessedTooltip: 'Guessed renderings are approved for the whole term',
  foundTooltip: '{ok} of {all} verses have a rendering or were denied',
  missingSr: 'Renderings missing in one or more verses',
  foundEvery: 'Renderings found in every verse',
  foundOrDenied: 'Renderings found or denied in every verse',
  guessedEvery: 'Guessed renderings found in every verse',
  note: 'Open the rendering discussion note for this term in Comments',
  noNote: 'Start a rendering discussion note for this term in Comments',
  status: 'Current chapter · {ref}',
  termCount: '{count} terms',
};

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

const showDrawnOnly = (what: string) => sonner(fill(STRINGS.drawnOnly, { what }));

type RowProps = {
  term: BiblicalTerm;
  snap: TermsSnapshot;
  verses: readonly string[];
  isCursor: boolean;
  onClick: () => void;
  /** Opens Edit renderings for the term. */
  onDoubleClick: () => void;
  /** Opens the term's rendering discussion in Comments. */
  onNote: () => void;
};

/** Keeps a click or double-click on a row's own button from reaching the row. */
const stopAtButton = (event: MouseEvent) => event.stopPropagation();

const CURSOR_RING =
  'tw:group-focus-within/terms:outline-2 tw:group-focus-within/terms:-outline-offset-2 tw:group-focus-within/terms:outline-ring';

function NoteButton({ className, onNote }: { className?: string; onNote: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className={`tw:size-7 tw:text-muted-foreground ${className ?? ''}`}
      aria-label={STRINGS.note}
      title={STRINGS.note}
      onClick={(event) => {
        event.stopPropagation();
        onNote();
      }}
      onDoubleClick={stopAtButton}
    >
      <MessageSquare />
    </Button>
  );
}

function Renderings({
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

/** A term on two rows: found count, term and gloss, then its renderings. */
function NarrowTermRow({ term, snap, verses, isCursor, onClick, onDoubleClick, onNote }: RowProps) {
  const selection = useCardSelection(BIBLICAL_TERMS_OWNER, term.id);
  const counts = termCounts(snap, term, verses);
  const isMissing = counts.ok < counts.all;
  return (
    // The listbox handles the keyboard (arrow keys and Enter); a click opens the term too.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <div
      id={`biblical-terms-row-${term.id}`}
      data-term-id={term.id}
      role="option"
      tabIndex={-1}
      aria-selected={selection === 'active'}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={`tw:grid tw:cursor-default tw:grid-cols-[52px_minmax(0,1fr)_auto] tw:border-b tw:py-1.5 tw:ps-3 tw:pe-2.5 ${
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
        <span
          lang="hbo"
          dir="rtl"
          className="tw:text-[14.5px] tw:font-semibold tw:whitespace-nowrap"
        >
          {term.lemma}
        </span>
        <span className="tw:truncate tw:text-[13px] tw:text-muted-foreground">{term.gloss}</span>
      </div>
      <div className="tw:col-start-2 tw:mt-0.5 tw:text-[13.5px] tw:leading-snug tw:break-words">
        <Renderings
          renderings={snap.renderings[term.id] ?? []}
          isGuessed={snap.guessedTermIds.includes(term.id)}
        />
      </div>
      {term.hasNote && (
        <NoteButton
          className="tw:col-start-3 tw:row-span-2 tw:row-start-1 tw:self-center"
          onNote={onNote}
        />
      )}
    </div>
  );
}

/** A term on one table row, as the original sketch's table. */
function WideTermRow({ term, snap, verses, isCursor, onClick, onDoubleClick, onNote }: RowProps) {
  const selection = useCardSelection(BIBLICAL_TERMS_OWNER, term.id);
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
      id={`biblical-terms-row-${term.id}`}
      data-term-id={term.id}
      aria-selected={selection === 'active'}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className={`tw:cursor-default tw:border-b ${
        cardSelectionClassName(selection) ||
        (isMissing ? 'tw:bg-destructive/5 tw:hover:bg-muted/50' : 'tw:hover:bg-muted/50')
      } ${isCursor ? CURSOR_RING : ''}`}
    >
      <TableCell className="tw:w-7 tw:px-0.5 tw:py-1 tw:text-center">
        {term.hasNote ? (
          <Button
            variant="ghost"
            size="icon"
            className="tw:size-6 tw:text-amber-600"
            aria-label={STRINGS.note}
            title={STRINGS.note}
            onClick={(event) => {
              event.stopPropagation();
              onNote();
            }}
            onDoubleClick={stopAtButton}
          >
            <Flag className="tw:size-3.5 tw:fill-amber-400" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="tw:size-6 tw:text-muted-foreground/40"
            aria-label={STRINGS.noNote}
            title={STRINGS.noNote}
            onClick={(event) => {
              event.stopPropagation();
              onNote();
            }}
            onDoubleClick={stopAtButton}
          >
            <Flag className="tw:size-3.5" />
          </Button>
        )}
      </TableCell>
      <TableCell className="tw:w-[1%] tw:px-2 tw:py-1 tw:text-center">{found}</TableCell>
      <TableCell className="tw:px-2 tw:py-1 tw:font-medium">
        <span lang="hbo" dir="rtl">
          {term.lemma}
        </span>
      </TableCell>
      <TableCell className="tw:px-2 tw:py-1">{term.category}</TableCell>
      <TableCell className="tw:px-2 tw:py-1">{term.gloss}</TableCell>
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
  const { verses, focus, takeover, showTakeover, showProjectText } = useCombinedEditor();
  const snap = useTermsStore();
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const rootRef = useRef<HTMLDivElement>(null);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const listRef = useRef<HTMLDivElement>(null);
  const isWide = useIsWide(rootRef);
  const [cursorId, setCursorId] = useState(BIBLICAL_TERMS[0].id);
  const [editTermId, setEditTermId] = useState<string | undefined>(undefined);
  const commentSummaries = useCommentSummaries();

  const current = focus ?? takeover;
  const activeTermId = current?.owner === BIBLICAL_TERMS_OWNER ? current.cardId : undefined;

  const openTerm = (termId: string): void => {
    const index = BIBLICAL_TERMS.findIndex((term) => term.id === termId);
    const neighbour = (by: number) => {
      const term = BIBLICAL_TERMS[index + by];
      if (!term) return undefined;
      return () => {
        setCursorId(term.id);
        openTerm(term.id);
      };
    };
    showTakeover({
      owner: BIBLICAL_TERMS_OWNER,
      cardId: termId,
      title: <OccurrencesTitle termId={termId} />,
      actions: <OccurrencesActions termId={termId} />,
      closeLabel: 'Close occurrences',
      isCloseLabelShown: true,
      previous: {
        label: 'Previous term',
        onSelect: neighbour(-1),
        disabledReason: 'This is the first term in the list',
      },
      next: {
        label: 'Next term',
        onSelect: neighbour(1),
        disabledReason: 'This is the last term in the list',
      },
      content: <BiblicalTermOccurrences key={termId} termId={termId} />,
    });
  };

  const toggleTerm = (termId: string) => {
    setCursorId(termId);
    if (activeTermId === termId) showProjectText();
    else openTerm(termId);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape' && activeTermId) {
      event.preventDefault();
      showProjectText();
      return;
    }
    // Enter on a row's own button (its note) is that button's, not the list's.
    if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      toggleTerm(cursorId);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const index = BIBLICAL_TERMS.findIndex((term) => term.id === cursorId);
    const next =
      BIBLICAL_TERMS[
        Math.max(
          0,
          Math.min(BIBLICAL_TERMS.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)),
        )
      ];
    setCursorId(next.id);
    // While a term's occurrences show, the arrow keys move them to the next term.
    if (activeTermId) openTerm(next.id);
    listRef.current
      ?.querySelector(`[data-term-id="${next.id}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  };

  /** The term's rendering discussion: Comments on the term's first verse. */
  const openTermNote = (term: BiblicalTerm) => {
    setCursorId(term.id);
    const verse = term.verses[0];
    const text = verses[verse - 1] ?? '';
    const span = findRenderings(text, snap.renderings[term.id] ?? [])[0];
    openVerseComments(commentSummaries, verse, {
      anchorText: span ? text.slice(span.start, span.end) : undefined,
      draft: fill(STRINGS.noteDraft, { gloss: term.gloss, lemma: term.lemma }),
    });
  };

  const rowProps = (term: BiblicalTerm) => ({
    term,
    snap,
    verses,
    isCursor: term.id === cursorId,
    onClick: () => toggleTerm(term.id),
    // A double-click's two clicks toggle the term open and closed again; keep its occurrences
    // showing behind the dialog.
    onDoubleClick: () => {
      setCursorId(term.id);
      openTerm(term.id);
      setEditTermId(term.id);
    },
    onNote: () => openTermNote(term),
  });

  return (
    <div
      ref={rootRef}
      className="tw:flex tw:h-full tw:min-h-0 tw:flex-col tw:bg-background tw:font-sans tw:text-sm tw:text-foreground"
    >
      <div
        role="toolbar"
        aria-label={STRINGS.toolbar}
        className="tw:flex tw:h-11 tw:shrink-0 tw:items-center tw:gap-1 tw:border-b tw:px-2"
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label={STRINGS.menu}
          title={STRINGS.menu}
          onClick={() => showDrawnOnly(STRINGS.menu)}
        >
          <Menu />
        </Button>
        <span
          className="tw:inline-flex"
          title={snap.canUndo ? STRINGS.undo : STRINGS.nothingToUndo}
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label={STRINGS.undo}
            disabled={!snap.canUndo}
            onClick={termsStore.undo}
          >
            <Undo />
          </Button>
        </span>
        <span
          className="tw:inline-flex"
          title={snap.canRedo ? STRINGS.redo : STRINGS.nothingToRedo}
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label={STRINGS.redo}
            disabled={!snap.canRedo}
            onClick={termsStore.redo}
          >
            <Redo />
          </Button>
        </span>
        <span className="tw:mx-1 tw:my-2.5 tw:w-px tw:self-stretch tw:bg-border" />
        <Button
          variant="ghost"
          size="icon"
          aria-label={STRINGS.editRenderings}
          title={STRINGS.editRenderings}
          onClick={() => setEditTermId(cursorId)}
        >
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={STRINGS.comparativeTexts}
          title={STRINGS.comparativeTexts}
          onClick={() => showDrawnOnly(STRINGS.comparativeTexts)}
        >
          <Columns2 />
        </Button>
      </div>
      <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-1.5 tw:border-b tw:px-2 tw:py-1.5">
        <Button
          variant="outline"
          className="tw:min-w-0 tw:flex-1 tw:justify-between"
          title={STRINGS.listTooltip}
          onClick={() => showDrawnOnly(STRINGS.listTooltip)}
        >
          <span className="tw:truncate">{STRINGS.listName}</span>
          <ChevronDown className="tw:opacity-50" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={STRINGS.filters}
          title={STRINGS.filters}
          onClick={() => showDrawnOnly(STRINGS.filters)}
        >
          <Funnel />
        </Button>
      </div>
      {!isWide && (
        <div
          aria-hidden
          className="tw:grid tw:shrink-0 tw:grid-cols-[52px_minmax(0,1fr)] tw:border-b tw:py-1 tw:ps-3 tw:pe-2.5 tw:text-[11.5px] tw:leading-snug tw:font-semibold tw:text-muted-foreground"
        >
          <span>{STRINGS.headFound}</span>
          <span>{STRINGS.headTermGloss}</span>
          <span className="tw:col-start-2">{STRINGS.headRenderings}</span>
        </div>
      )}
      {isWide ? (
        <div ref={listRef} className="tw:min-h-0 tw:flex-1 tw:overflow-auto">
          <Table
            aria-label={STRINGS.terms}
            aria-labelledby={undefined}
            aria-activedescendant={`biblical-terms-row-${cursorId}`}
            onKeyDown={handleKeyDown}
            className="tw:group/terms"
          >
            <TableHeader className="tw:sticky tw:top-0 tw:z-10 tw:bg-background">
              <tr className="tw:border-b">
                <TableHead className="tw:h-8 tw:w-7 tw:px-0.5">
                  <span className="tw:sr-only">{STRINGS.headNote}</span>
                </TableHead>
                <TableHead className="tw:h-8 tw:px-2 tw:text-muted-foreground">
                  {STRINGS.headFound}
                </TableHead>
                <TableHead className="tw:h-8 tw:px-2 tw:text-muted-foreground">
                  {STRINGS.headTerm}
                </TableHead>
                <TableHead className="tw:h-8 tw:px-2 tw:text-muted-foreground">
                  {STRINGS.headCategory}
                </TableHead>
                <TableHead className="tw:h-8 tw:px-2 tw:text-muted-foreground">
                  {STRINGS.headGloss}
                </TableHead>
                <TableHead className="tw:h-8 tw:px-2 tw:text-muted-foreground">
                  {STRINGS.headCounts}
                </TableHead>
                <TableHead className="tw:h-8 tw:px-2 tw:text-muted-foreground">
                  {STRINGS.headRenderings}
                </TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {BIBLICAL_TERMS.map((term) => (
                <WideTermRow key={term.id} {...rowProps(term)} />
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div
          ref={listRef}
          role="listbox"
          tabIndex={0}
          aria-label={STRINGS.terms}
          aria-activedescendant={`biblical-terms-row-${cursorId}`}
          onKeyDown={handleKeyDown}
          className="tw:group/terms tw:min-h-0 tw:flex-1 tw:overflow-auto tw:outline-none"
        >
          {BIBLICAL_TERMS.map((term) => (
            <NarrowTermRow key={term.id} {...rowProps(term)} />
          ))}
        </div>
      )}
      <div className="tw:flex tw:shrink-0 tw:justify-between tw:gap-2 tw:border-t tw:px-2.5 tw:py-1 tw:text-xs tw:whitespace-nowrap tw:text-muted-foreground">
        <span className="tw:truncate">
          {fill(STRINGS.status, { ref: `${COMBINED_BOOK} ${COMBINED_CHAPTER}` })}
        </span>
        <span>{fill(STRINGS.termCount, { count: BIBLICAL_TERMS.length })}</span>
      </div>
      <EditRenderingsDialog termId={editTermId} onClose={() => setEditTermId(undefined)} />
    </div>
  );
}
