/**
 * The four sections of the "This verse" tab: the Biblical terms, the source-language words, the
 * comments and the check results of the editor's current verse. Each reads the store its own bet
 * keeps and opens a card the way that bet's tab does, so a card opened here shows as selected (or
 * last selected) there too.
 */
import { Badge, Button } from 'platform-bible-react';
import {
  Ban,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleX,
  MessageSquare,
  MessageSquarePlus,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import {
  type CommentThreadSummary,
  requestComments,
  threadsOnVerse,
  useCommentSummaries,
} from '../combined-comments.store';
import {
  cardSelectionClassName,
  type EditorLocation,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { COMBINED_CHAPTER } from '../combined-text.data';
import {
  BIBLICAL_TERMS,
  BIBLICAL_TERMS_OWNER,
  type BiblicalTerm,
  occurrenceStatus,
  type OccurrenceStatus,
  useTermsStore,
} from './biblical-terms-data';
import {
  BiblicalTermOccurrences,
  OccurrencesActions,
  OccurrencesTitle,
} from './biblical-terms-occurrences';
import { Renderings } from './biblical-terms-panel';
import type { CheckingResult } from './checking-assistant-results.data';
import {
  createCheckingStore,
  currentResults,
  type CheckingStore,
  useCheckingState,
  useMountedCheckingStore,
} from './checking-assistant-store';
import { AnswerChip, ResultChip, useCheckingSelection } from './checking-assistant-question-card';
import { creatorOf, shortDate, type Thread } from './comments-data';
import { useCommentsLive } from './comments-live.store';
import { ThreadIcon } from './comments-thread';
import { DICTIONARY_TAB_ID } from './exegetical.bet';
import { LEXICON, SOURCE_VERSES } from './exegetical-hebrew.data';
import { selectWord, useExegeticalState } from './exegetical-store';

const STRINGS = {
  none: 'None in this verse',
  expand: (title: string) => `Show ${title}`,
  collapse: (title: string) => `Hide ${title}`,
  terms: 'Biblical terms',
  termTitle: 'Show this term’s occurrences in the project window',
  status: {
    found: 'Rendering found in this verse',
    missing: 'Rendering missing in this verse',
    denied: 'Denied: this verse doesn’t need the term',
  } satisfies Record<OccurrenceStatus, string>,
  previousTerm: 'Previous term',
  nextTerm: 'Next term',
  firstTerm: 'This is the first term in this verse',
  lastTerm: 'This is the last term in this verse',
  closeOccurrences: 'Close occurrences',
  dictionary: 'Dictionary',
  wordTitle: 'Open this word’s entry in the Dictionary tab',
  senseInVerse: (sense: number, gloss: string) => `Here: sense ${sense}, ${gloss}`,
  comments: 'Comments',
  addComment: 'Add comment',
  openThread: 'Open this comment',
  resolved: 'Resolved',
  commentOnVerse: 'Comment on this verse',
  checks: 'Check results',
  resultTitle: 'Show this result in the project text',
};

// #region section shell

/**
 * A section of the tab: a muted header bar (chevron, title, count) that collapses and expands its
 * body, and "None in this verse" when it has nothing to show.
 */
function OverviewSection({
  title,
  count,
  action,
  children,
}: {
  title: string;
  count: number;
  /** A control at the header's end, such as Add comment. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(true);
  const Chevron = isOpen ? ChevronDown : ChevronRight;
  return (
    <section className="tw:border-b">
      <div className="tw:flex tw:min-h-8 tw:items-center tw:gap-2 tw:bg-muted/60 tw:pe-2">
        <button
          type="button"
          aria-expanded={isOpen}
          title={isOpen ? STRINGS.collapse(title) : STRINGS.expand(title)}
          onClick={() => setIsOpen((open) => !open)}
          className="tw:flex tw:min-w-0 tw:flex-1 tw:items-center tw:gap-1.5 tw:self-stretch tw:ps-2 tw:text-start tw:text-xs tw:font-semibold tw:text-muted-foreground tw:hover:text-foreground"
        >
          <Chevron className="tw:size-4 tw:shrink-0" />
          <span className="tw:truncate">{title}</span>
          <Badge variant="muted" className="tw:h-4 tw:px-1.5 tw:text-[11px] tw:tabular-nums">
            {count}
          </Badge>
        </button>
        {action}
      </div>
      {isOpen &&
        (count === 0 ? (
          <p className="tw:m-0 tw:px-3 tw:py-2 tw:text-xs tw:text-muted-foreground">
            {STRINGS.none}
          </p>
        ) : (
          <div className="tw:space-y-1 tw:p-1.5">{children}</div>
        ))}
    </section>
  );
}

const ROW_CLASS =
  'tw:block tw:w-full tw:rounded-md tw:px-2 tw:py-1.5 tw:text-start tw:hover:bg-muted/50 tw:focus-visible:ring-2 tw:focus-visible:ring-ring tw:focus-visible:outline-none';

// #endregion

// #region Biblical terms

function TermStatusIcon({ status }: { status: OccurrenceStatus }) {
  const className = 'tw:mt-0.5 tw:size-4 tw:shrink-0';
  if (status === 'found') return <CircleCheck className={`${className} tw:text-green-700`} />;
  if (status === 'denied') return <Ban className={`${className} tw:text-muted-foreground`} />;
  return <CircleX className={`${className} tw:text-destructive`} />;
}

function TermRow({
  term,
  status,
  onToggle,
}: {
  term: BiblicalTerm;
  status: OccurrenceStatus;
  onToggle: () => void;
}) {
  const snap = useTermsStore();
  const selection = useCardSelection(BIBLICAL_TERMS_OWNER, term.id);
  return (
    <button
      type="button"
      title={STRINGS.termTitle}
      aria-pressed={selection === 'active'}
      onClick={onToggle}
      className={`${ROW_CLASS} tw:flex tw:gap-2 ${cardSelectionClassName(selection)}`}
    >
      <span title={STRINGS.status[status]} className="tw:inline-flex">
        <TermStatusIcon status={status} />
        <span className="tw:sr-only">{STRINGS.status[status]}</span>
      </span>
      <span className="tw:min-w-0 tw:flex-1">
        <span className="tw:flex tw:min-w-0 tw:items-baseline tw:gap-2">
          <span
            lang="hbo"
            dir="rtl"
            className="tw:text-[14.5px] tw:font-semibold tw:whitespace-nowrap"
          >
            {term.lemma}
          </span>
          <span className="tw:truncate tw:text-[13px] tw:text-muted-foreground">{term.gloss}</span>
        </span>
        <span className="tw:block tw:text-[13px] tw:leading-snug tw:break-words">
          <Renderings
            renderings={snap.renderings[term.id] ?? []}
            isGuessed={snap.guessedTermIds.includes(term.id)}
          />
        </span>
      </span>
    </button>
  );
}

export function VerseTermsSection({ location }: { location: EditorLocation }) {
  const { verses, takeover, showTakeover, showProjectText } = useCombinedEditor();
  const snap = useTermsStore();
  const terms =
    location.chapter === COMBINED_CHAPTER
      ? BIBLICAL_TERMS.filter((term) => term.verses.includes(location.verse))
      : [];
  const verseText = verses[location.verse - 1] ?? '';

  // The same occurrences the Biblical terms tab shows, with Previous and Next stepping through this
  // verse's terms.
  const openTerm = (termId: string): void => {
    const index = terms.findIndex((term) => term.id === termId);
    const neighbour = (by: number) => {
      const term = index < 0 ? undefined : terms[index + by];
      return term ? () => openTerm(term.id) : undefined;
    };
    showTakeover({
      owner: BIBLICAL_TERMS_OWNER,
      cardId: termId,
      title: <OccurrencesTitle termId={termId} />,
      actions: <OccurrencesActions termId={termId} />,
      closeLabel: STRINGS.closeOccurrences,
      openTab: { tabId: 'combined-verse-overview-tab', label: 'This verse' },
      previous: {
        label: STRINGS.previousTerm,
        onSelect: neighbour(-1),
        disabledReason: STRINGS.firstTerm,
      },
      next: { label: STRINGS.nextTerm, onSelect: neighbour(1), disabledReason: STRINGS.lastTerm },
      content: <BiblicalTermOccurrences key={termId} termId={termId} />,
    });
  };
  const toggleTerm = (termId: string) => {
    if (takeover?.owner === BIBLICAL_TERMS_OWNER && takeover.cardId === termId) showProjectText();
    else openTerm(termId);
  };

  return (
    <OverviewSection title={STRINGS.terms} count={terms.length}>
      {terms.map((term) => (
        <TermRow
          key={term.id}
          term={term}
          status={occurrenceStatus(snap, term.id, location.verse, verseText)}
          onToggle={() => toggleTerm(term.id)}
        />
      ))}
    </OverviewSection>
  );
}

// #endregion

// #region Dictionary

export function VerseDictionarySection({ location }: { location: EditorLocation }) {
  const { activateTab } = useCombinedEditor();
  const { selectedWord } = useExegeticalState();
  const source =
    location.chapter === COMBINED_CHAPTER
      ? SOURCE_VERSES.find((candidate) => candidate.verse === location.verse)
      : undefined;
  const selectedLemmaId =
    selectedWord?.verse === location.verse ? source?.words[selectedWord.index]?.lemmaId : undefined;
  // One row per entry, at the word that first uses it, as the Dictionary's word buttons do.
  const seen = new Set<string>();
  const words = (source?.words ?? []).flatMap((word, index) => {
    if (!word.lemmaId || seen.has(word.lemmaId)) return [];
    seen.add(word.lemmaId);
    return [{ word, index, lemmaId: word.lemmaId }];
  });

  return (
    <OverviewSection title={STRINGS.dictionary} count={words.length}>
      {words.map(({ word, index, lemmaId }) => {
        const entry = LEXICON[lemmaId];
        const sense = entry.senses[word.sense - 1];
        const isSelected = lemmaId === selectedLemmaId;
        return (
          <button
            key={lemmaId}
            type="button"
            title={STRINGS.wordTitle}
            aria-pressed={isSelected}
            onClick={() => {
              selectWord({ verse: location.verse, index });
              activateTab(DICTIONARY_TAB_ID);
            }}
            className={`${ROW_CLASS} ${isSelected ? 'tw:bg-muted' : ''}`}
          >
            <span className="tw:flex tw:min-w-0 tw:flex-wrap tw:items-baseline tw:gap-x-2">
              <span dir="rtl" lang="he" className="tw:font-serif tw:text-base">
                {entry.lemma}
              </span>
              <span className="tw:text-[13px] tw:italic">{entry.transliteration}</span>
              <span className="tw:min-w-0 tw:truncate tw:text-[13px] tw:text-muted-foreground">
                {entry.senses[0].gloss}
              </span>
            </span>
            {word.sense > 1 && sense && (
              <span className="tw:block tw:text-xs tw:text-muted-foreground">
                {STRINGS.senseInVerse(word.sense, sense.gloss)}
              </span>
            )}
          </button>
        );
      })}
    </OverviewSection>
  );
}

// #endregion

// #region Comments

/** A thread as the section lists it: with its text when the Comments bet has published it. */
type VerseThread = { summary: CommentThreadSummary; thread?: Thread };

function ThreadRow({ summary, thread }: VerseThread) {
  const first = thread?.comments.find((comment) => comment.contents) ?? thread?.comments[0];
  return (
    <button
      type="button"
      title={STRINGS.openThread}
      onClick={() =>
        requestComments({
          kind: 'dialog',
          chapter: summary.chapter,
          verse: summary.verse,
          threadId: summary.id,
        })
      }
      className={`${ROW_CLASS} tw:flex tw:gap-2`}
    >
      <span className="tw:mt-0.5 tw:shrink-0">
        {thread ? (
          <ThreadIcon thread={thread} />
        ) : (
          <MessageSquare className="tw:size-4 tw:text-muted-foreground" aria-hidden />
        )}
      </span>
      <span className="tw:min-w-0 tw:flex-1">
        <span className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:text-muted-foreground">
          {thread ? (
            <>
              <b className="tw:truncate tw:font-semibold tw:text-foreground">{creatorOf(thread)}</b>
              {first && <span className="tw:shrink-0">{shortDate(first.date)}</span>}
            </>
          ) : (
            <span>{STRINGS.commentOnVerse}</span>
          )}
          {summary.isResolved && (
            <Badge variant="muted" className="tw:ms-auto tw:shrink-0">
              {STRINGS.resolved}
            </Badge>
          )}
        </span>
        {first?.contents && (
          <span className="tw:block tw:truncate tw:text-[13px]">
            {first.contents.split('\n')[0]}
          </span>
        )}
      </span>
    </button>
  );
}

export function VerseCommentsSection({ location }: { location: EditorLocation }) {
  const summaries = useCommentSummaries();
  // The Comments bet publishes its threads' text while it is in the window; without it only the
  // summaries are known.
  const live = useCommentsLive();
  const threads: VerseThread[] = threadsOnVerse(summaries, location.chapter, location.verse).map(
    (summary) => ({
      summary,
      thread: live?.threads.find((candidate) => candidate.id === summary.id),
    }),
  );
  return (
    <OverviewSection
      title={STRINGS.comments}
      count={threads.length}
      action={
        <Button
          variant="ghost"
          size="sm"
          className="tw:h-6 tw:gap-1 tw:px-1.5 tw:text-xs"
          onClick={() =>
            requestComments({
              kind: 'dialog',
              chapter: location.chapter,
              verse: location.verse,
              isNew: true,
            })
          }
        >
          <MessageSquarePlus className="tw:size-3.5" />
          {STRINGS.addComment}
        </Button>
      }
    >
      {threads.map(({ summary, thread }) => (
        <ThreadRow key={summary.id} summary={summary} thread={thread} />
      ))}
    </OverviewSection>
  );
}

// #endregion

// #region Check results

function ResultRow({ store, result }: { store: CheckingStore; result: CheckingResult }) {
  const state = useCheckingState(store);
  const { toggle } = useCheckingSelection(store);
  const selection = useCardSelection('checkingAssistant', result.id);
  return (
    <button
      type="button"
      title={STRINGS.resultTitle}
      aria-pressed={selection === 'active'}
      onClick={() => toggle(result)}
      className={`${ROW_CLASS} tw:space-y-1 ${cardSelectionClassName(selection)}`}
    >
      <span className="tw:flex tw:flex-wrap tw:items-center tw:gap-1.5">
        <ResultChip result={result} />
        <span className="tw:flex-1" />
        <AnswerChip answer={state.answers[result.id]} />
      </span>
      <span className="tw:block tw:text-[13px] tw:leading-snug">{result.question}</span>
    </button>
  );
}

export function VerseChecksSection({ location }: { location: EditorLocation }) {
  const { verses } = useCombinedEditor();
  // The Checking Assistant tab owns the results' store while it is mounted, so answers given from
  // here show in its list. Until it mounts (or without that bet) a store of this tab's own stands
  // in, starting from the same results.
  const mounted = useMountedCheckingStore();
  const [ownStore] = useState(createCheckingStore);
  const store = mounted ?? ownStore;
  const state = useCheckingState(store);
  const results =
    location.chapter === COMBINED_CHAPTER
      ? currentResults(verses, state).filter((result) => result.verse === location.verse)
      : [];
  return (
    <OverviewSection title={STRINGS.checks} count={results.length}>
      {results.map((result) => (
        <ResultRow key={result.id} store={store} result={result} />
      ))}
    </OverviewSection>
  );
}

// #endregion
