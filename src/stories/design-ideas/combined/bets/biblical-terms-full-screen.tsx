/**
 * Biblical terms in full screen: a dialog over nearly the whole app area with the terms table on
 * top, the selected term's occurrences below it (whole verses, each reference in a column to its
 * left), and the term's rendering comments to the side. The table is the tab's own (the tab passes
 * it in), so filters, renderings and denials are the same in both; the occurrences show here
 * instead of taking over the project editor's place.
 */
import {
  Z_INDEX_MODAL_BACKDROP,
  Badge,
  Button,
  Dialog,
  DialogContent,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from 'platform-bible-react';
import { MessageSquarePlus, Pencil } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';
import { threadsOnVerse, useCommentSummaries } from '../combined-comments.store';
import { COMBINED_CHAPTER, verseRef } from '../combined-text.data';
import { useCommentsLive } from './comments-live.store';
import { shortDate } from './comments-data';
import { findTerm, isGenesisTerm } from './biblical-terms-data';
import {
  FULL_APP_INSET_BACKDROP_CLASS_NAME,
  FULL_APP_INSET_DIALOG_CLASS_NAME,
} from '../combined-full-app-dialog';
import { FullViewHeader } from '../combined-full-view-header';
import { type ChapterKey } from './exegetical-chapters';
import { ChapterScopeToggle } from './exegetical-occurrences.component';
import type { OccurrenceScope } from './exegetical-store';
import {
  BiblicalTermOccurrences,
  OccurrencesActions,
  TermTitle,
  type VerseToMark,
} from './biblical-terms-occurrences';

const STRINGS = {
  title: 'Biblical terms',
  edit: 'Edit',
  editTooltip: 'Edit renderings',
  description:
    'The terms table, the selected term’s occurrences below it and its rendering comments beside them.',
  comments: 'Rendering comments',
  addComment: 'Add comment',
  noTerm: 'Select a term in the table to see its occurrences.',
  noComments: 'No comments on this term’s verses yet.',
  resolved: 'Resolved',
  openThread: 'Open this comment',
  commentOn: 'Comment on {ref}',
};

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

/**
 * The comment threads on the term's verses, read-only: each thread's reference and its comments
 * (author, date, text). Clicking a thread opens it in the comment dialog.
 */
function RenderingComments({
  termId,
  onOpenThread,
  onAddComment,
}: {
  termId: string | undefined;
  onOpenThread: (verse: number, threadId: string) => void;
  onAddComment: () => void;
}) {
  const live = useCommentsLive();
  const summaries = useCommentSummaries();
  const term = termId ? findTerm(termId) : undefined;
  // Comments in this sketch are on Genesis 1 only.
  const termVerses = term && isGenesisTerm(term) ? term.verses : [];
  // The Comments bet publishes its threads while it is mounted; until then only the summaries are
  // known, so each thread shows as its reference alone.
  const threads = live
    ? live.threads
        .filter(
          (thread) => thread.chapter === COMBINED_CHAPTER && termVerses.includes(thread.verse),
        )
        .map((thread) => ({
          id: thread.id,
          verse: thread.verse,
          isResolved: thread.status === 'Resolved',
          comments: thread.comments.filter((comment) => comment.contents),
        }))
    : termVerses.flatMap((verse) =>
        threadsOnVerse(summaries, COMBINED_CHAPTER, verse).map((thread) => ({
          id: thread.id,
          verse,
          isResolved: thread.isResolved,
          comments: [],
        })),
      );
  return (
    <div className="tw:flex tw:h-full tw:min-h-0 tw:flex-col">
      {/* Narrow, the heading wraps first; narrower still, Add comment shows its icon only. */}
      <div className="tw:@container tw:flex tw:min-h-10 tw:shrink-0 tw:items-center tw:justify-between tw:gap-2 tw:border-b tw:px-3 tw:py-1">
        <span className="tw:min-w-0 tw:text-sm tw:leading-tight tw:font-semibold">
          {STRINGS.comments}
        </span>
        <span
          className="tw:inline-flex tw:shrink-0"
          title={term ? STRINGS.addComment : STRINGS.noTerm}
        >
          <Button
            variant="outline"
            size="sm"
            className="tw:px-2 tw:@min-[15rem]:px-3"
            aria-label={STRINGS.addComment}
            disabled={!term}
            onClick={onAddComment}
          >
            <MessageSquarePlus />
            <span className="tw:hidden tw:@min-[15rem]:inline">{STRINGS.addComment}</span>
          </Button>
        </span>
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:space-y-2 tw:overflow-auto tw:p-3">
        {term && threads.length === 0 && (
          <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">{STRINGS.noComments}</p>
        )}
        {threads.map((thread) => (
          <button
            key={thread.id}
            type="button"
            title={STRINGS.openThread}
            onClick={() => onOpenThread(thread.verse, thread.id)}
            className="tw:block tw:w-full tw:rounded-lg tw:border tw:p-2 tw:text-start tw:hover:bg-muted/60 tw:focus-visible:ring-2 tw:focus-visible:ring-ring tw:focus-visible:outline-none"
          >
            <span className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:font-medium tw:text-muted-foreground">
              {thread.comments.length
                ? verseRef(thread.verse)
                : fill(STRINGS.commentOn, { ref: verseRef(thread.verse) })}
              {thread.isResolved && <Badge variant="muted">{STRINGS.resolved}</Badge>}
            </span>
            {thread.comments.map((comment) => (
              <span key={comment.id} className="tw:mt-1.5 tw:block tw:text-sm">
                <span className="tw:text-xs tw:text-muted-foreground">
                  <b className="tw:font-semibold tw:text-foreground">{comment.user}</b> ·{' '}
                  {shortDate(comment.date)}
                </span>
                <span className="tw:block tw:whitespace-pre-wrap">{comment.contents}</span>
              </span>
            ))}
          </button>
        ))}
      </div>
    </div>
  );
}

export function BiblicalTermsFullScreen({
  isOpen,
  onClose,
  termId,
  termsTable,
  listSelector,
  onOpenThread,
  onAddComment,
  onEdit,
  onAddRendering,
  onAddVerseRendering,
  isAllBooks = false,
  scope,
}: {
  isOpen: boolean;
  onClose: () => void;
  /** The selected term, whose occurrences and comments show. */
  termId: string | undefined;
  /** The tab's caption and terms table. */
  termsTable: ReactNode;
  /** Which Biblical terms list is shown, beside the title. */
  listSelector: ReactNode;
  onOpenThread: (verse: number, threadId: string) => void;
  onAddComment: () => void;
  /** Opens Edit renderings for the selected term. */
  onEdit: () => void;
  /** Opens Edit renderings for the selected term with `text` added, unsaved. */
  onAddRendering: (text: string) => void;
  /** Opens Edit renderings with a verse whose rendering is missing, to mark the rendering in. */
  onAddVerseRendering: (termId: string, verse: VerseToMark) => void;
  /** Whether the occurrences are the term's in every book. */
  isAllBooks?: boolean;
  /** The occurrences' chapter or All books, as the tab's occurrences toggle it. */
  scope: {
    chapter: ChapterKey;
    value: OccurrenceScope;
    onChange: (value: OccurrenceScope) => void;
  };
}) {
  // The occurrences row's places for the occurrences' steps and summary, once they mount.
  const [stepsSlot, setStepsSlot] = useState<HTMLElement | undefined>(undefined);
  const [summarySlot, setSummarySlot] = useState<HTMLElement | undefined>(undefined);
  return (
    // Not modal, so the title bar above it stays usable; a non-modal dialog has no backdrop of its
    // own, so the blurred one covering the rest of the app is drawn here.
    <Dialog modal={false} open={isOpen} onOpenChange={(open) => !open && onClose()}>
      {isOpen &&
        createPortal(
          <div
            aria-hidden
            className={`tw:fixed tw:inset-0 tw:bg-black/10 ${FULL_APP_INSET_BACKDROP_CLASS_NAME}`}
            style={{ zIndex: Z_INDEX_MODAL_BACKDROP }}
          />,
          document.body,
        )}
      <DialogContent
        showCloseButton={false}
        className={FULL_APP_INSET_DIALOG_CLASS_NAME}
        // Only Escape, Close and ✕ close it: a click outside, such as on the title bar, leaves it
        // open.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <FullViewHeader
          title={STRINGS.title}
          titleAside={listSelector}
          description={STRINGS.description}
          onClose={onClose}
        />
        <ResizablePanelGroup orientation="horizontal" className="tw:min-h-0 tw:flex-1">
          <ResizablePanel id="biblical-terms-full-screen-main" defaultSize={74} minSize={40}>
            <ResizablePanelGroup orientation="vertical">
              <ResizablePanel id="biblical-terms-full-screen-table" defaultSize={55} minSize={20}>
                {termsTable}
              </ResizablePanel>
              <ResizableHandle withHandle />
              <ResizablePanel
                id="biblical-terms-full-screen-occurrences"
                defaultSize={45}
                minSize={15}
              >
                {termId ? (
                  <div className="tw:flex tw:h-full tw:min-h-0 tw:flex-col">
                    {/* The term, its actions centred, and the chapter | All toggle at the end. */}
                    <div className="tw:grid tw:min-h-10 tw:shrink-0 tw:grid-cols-[1fr_auto_1fr] tw:items-center tw:gap-2 tw:border-b tw:px-3 tw:py-1">
                      <span className="tw:flex tw:min-w-0 tw:items-baseline tw:gap-2">
                        <span className="tw:min-w-0 tw:truncate">
                          <TermTitle termId={termId} />
                        </span>
                        {/* The term's category and found count. */}
                        <span
                          ref={(element) => setSummarySlot(element ?? undefined)}
                          className="tw:min-w-0 tw:shrink"
                        />
                      </span>
                      <span className="tw:flex tw:items-center tw:gap-2">
                        <OccurrencesActions termId={termId} onAddRendering={onAddRendering} />
                        <Button
                          variant="outline"
                          size="sm"
                          className="tw:h-7"
                          title={STRINGS.editTooltip}
                          onClick={onEdit}
                        >
                          <Pencil />
                          {STRINGS.edit}
                        </Button>
                      </span>
                      <span className="tw:flex tw:items-center tw:justify-end tw:gap-2">
                        {/* The occurrences' position, Previous and Next occurrence. */}
                        <span
                          ref={(element) => setStepsSlot(element ?? undefined)}
                          className="tw:flex tw:items-center tw:gap-1"
                        />
                        <ChapterScopeToggle
                          chapter={scope.chapter}
                          value={scope.value}
                          onChange={scope.onChange}
                        />
                      </span>
                    </div>
                    <div className="tw:min-h-0 tw:flex-1">
                      <BiblicalTermOccurrences
                        key={termId}
                        termId={termId}
                        canDrillIn={false}
                        isAllBooks={isAllBooks}
                        isWholeVerse
                        isReferenceBeside
                        stepsContainer={stepsSlot}
                        summaryContainer={summarySlot}
                        onAddVerseRendering={onAddVerseRendering}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="tw:p-4 tw:text-sm tw:text-muted-foreground">{STRINGS.noTerm}</p>
                )}
              </ResizablePanel>
            </ResizablePanelGroup>
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel id="biblical-terms-full-screen-comments" defaultSize={26} minSize={15}>
            <RenderingComments
              termId={termId}
              onOpenThread={onOpenThread}
              onAddComment={onAddComment}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      </DialogContent>
    </Dialog>
  );
}
