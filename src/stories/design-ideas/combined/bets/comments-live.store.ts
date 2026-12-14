/**
 * The Comments tab's threads and reply drafts, kept current for the thread card it shows inside the
 * project text. That card is rendered by the project editor, outside the tab's React tree, so it
 * reads the tab's state here instead of through props.
 */
import { useSyncExternalStore } from 'react';
import type { ConflictChoice, Thread } from './comments-data';

/** A reply being typed to a thread, shared by its card in the list and in the text. */
export type ReplyDraft = { text: string; assign?: string };

/** What the in-text card can do; each runs against the tab's current state. */
export type CommentsActions = {
  setDraft: (threadId: string, draft: ReplyDraft | undefined) => void;
  saveReply: (thread: Thread, resolve: boolean) => void;
  saveChoice: (threadId: string, choice: ConflictChoice) => void;
  reopen: (threadId: string) => void;
  /** Moves the thread out of the text into the comment window. */
  popOut: (thread: Thread) => void;
  /** Selects a thread as clicking its card in the list does. */
  select: (thread: Thread) => void;
};

export type CommentsLive = {
  threads: readonly Thread[];
  drafts: Readonly<Record<string, ReplyDraft>>;
  /** The threads the Comments list shows, in its order. */
  listedIds: readonly string[];
  actions: CommentsActions;
};

let live: CommentsLive | undefined;
const listeners = new Set<() => void>();

/** For the Comments tab: replaces what the in-text card sees. */
export function publishCommentsLive(next: CommentsLive | undefined) {
  live = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCommentsLive(): CommentsLive | undefined {
  return useSyncExternalStore(subscribe, () => live);
}
