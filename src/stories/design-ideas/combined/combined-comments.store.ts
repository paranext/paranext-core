/**
 * How other bets reach the Comments bet: whether a verse has comments, and asking the Comments tab
 * to start a new comment or show a verse's comments. The Comments bet owns the threads; it
 * publishes a summary here with {@link publishCommentSummaries} and handles the requests with
 * {@link subscribeToCommentRequests}. Other bets only read summaries and send requests.
 */
import { useSyncExternalStore } from 'react';

/** One comment thread as other bets see it. */
export type CommentThreadSummary = {
  id: string;
  /** Chapter and verse in Genesis the thread is on. */
  chapter: number;
  verse: number;
  isResolved: boolean;
};

/**
 * The tab a request came from: the Comments tab offers a big Back button to it (labelled "Back to "
 * and `label`, the tab's title) until the user moves on in the Comments list. Back ends any comment
 * shown in the text, brings the tab forward, then calls `onReturn` (to show again what the user
 * left there, such as a check's result).
 */
export type CommentsReturnTo = { tabId: string; label: string; onReturn?: () => void };

/** What a bet asks of the Comments tab. */
export type CommentRequest = (
  | {
      kind: 'new';
      chapter: number;
      verse: number;
      /** The words the comment is about, when the request comes from a selection or a finding. */
      anchorText?: string;
      /** Text to start the comment with, which the user can change before posting. */
      draft?: string;
    }
  | {
      kind: 'show';
      chapter: number;
      verse: number;
      /**
       * The thread to select and show in the text. Without it (and without `selectFirst`) the
       * Comments list only shows the verse's comments, and nothing is selected.
       */
      threadId?: string;
      /** Selects the verse's first thread when no `threadId` is given. Defaults to false. */
      selectFirst?: boolean;
    }
  | {
      /**
       * The full-size comment dialog over the current screen, without bringing the Comments tab
       * forward or changing its filters; closing it leaves the user where they were. It shows
       * `threadId`, or the verse's first thread; with `isNew`, or when the verse has none, it
       * starts a new comment on `anchorText` (or the verse's first word) with `draft`.
       */
      kind: 'dialog';
      chapter: number;
      verse: number;
      threadId?: string;
      anchorText?: string;
      draft?: string;
      isNew?: boolean;
    }
) & { returnTo?: CommentsReturnTo };

let summaries: readonly CommentThreadSummary[] = [];
const summaryListeners = new Set<() => void>();
const requestListeners = new Set<(request: CommentRequest) => void>();

/** For the Comments bet: replaces the summaries other bets see. */
export function publishCommentSummaries(next: readonly CommentThreadSummary[]) {
  summaries = next;
  summaryListeners.forEach((listener) => listener());
}

function subscribeToSummaries(listener: () => void) {
  summaryListeners.add(listener);
  return () => {
    summaryListeners.delete(listener);
  };
}

/** Every thread's summary, kept current. */
export function useCommentSummaries(): readonly CommentThreadSummary[] {
  return useSyncExternalStore(subscribeToSummaries, () => summaries);
}

/** The threads on one verse of Genesis, resolved ones included. */
export function threadsOnVerse(
  all: readonly CommentThreadSummary[],
  chapter: number,
  verse: number,
): CommentThreadSummary[] {
  return all.filter((thread) => thread.chapter === chapter && thread.verse === verse);
}

/**
 * Asks the Comments tab to start a comment or show a verse's comments. The Comments bet brings its
 * tab to the front. Does nothing when the window has no Comments bet.
 */
export function requestComments(request: CommentRequest) {
  requestListeners.forEach((listener) => listener(request));
}

/** For the Comments bet: handles requests from other bets. Returns the unsubscriber. */
export function subscribeToCommentRequests(listener: (request: CommentRequest) => void) {
  requestListeners.add(listener);
  return () => {
    requestListeners.delete(listener);
  };
}
