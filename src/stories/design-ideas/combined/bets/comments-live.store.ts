/**
 * The Comments bet's threads, reply drafts and new comment, kept current for the cards and the bar
 * it shows in the project editor. The editor renders them outside the bet's React tree, so they
 * read its state here instead of through props.
 */
import { useSyncExternalStore } from 'react';
import type { ConflictChoice, RichRun, Thread } from './comments-data';

/** The words a new comment is anchored to: `text` at `start` in the verse. */
export type CommentAnchor = { chapter: number; verse: number; start: number; text: string };

/**
 * A reply being typed to a thread, shared by its card in the text and the thread dialog; what is
 * not set stays as the thread has it.
 */
export type ReplyDraft = {
  /** The plain text; with `rich`, its bold and italic runs too (the thread dialog's editor). */
  text: string;
  rich?: readonly RichRun[];
  assign?: string;
  tagId?: number;
  language?: string;
  /** The words the thread moves to when the reply is saved. */
  reattach?: CommentAnchor;
};

/** A new comment being written under its verse. */
export type NewCommentDraft = {
  anchor: CommentAnchor;
  text: string;
  tagId: number;
  assign: string;
};

/** A comment of the user's own being edited in place: its new text, with its formatting. */
export type CommentEdit = {
  threadId: string;
  commentId: string;
  text: string;
  rich?: readonly RichRun[];
};

/** What a save adds to a thread: a comment, an assignment, a tag, and whether it resolves. */
export type CommentRequestToSave = {
  text: string;
  rich?: readonly RichRun[];
  language?: string;
  assign: string;
  tagId: number;
  resolve: boolean;
  reattach?: CommentAnchor;
  isUnresolved?: boolean;
};

/** What saving a reply also does to its thread. */
export type ReplyOutcome = 'resolve' | 'reopen';

/** What the cards and the bar can do; each runs against the bet's current state. */
export type CommentsActions = {
  setDraft: (threadId: string, draft: ReplyDraft | undefined) => void;
  /** Saves the reply (if any); `outcome` also resolves or reopens the thread. */
  saveReply: (thread: Thread, outcome?: ReplyOutcome) => void;
  saveChoice: (threadId: string, choice: ConflictChoice) => void;
  /** Saves a conflict note's choice without resolving it. */
  keepChoice: (threadId: string, choice: ConflictChoice) => void;
  reopen: (threadId: string) => void;
  /** Moves the thread out of the text into the thread dialog. */
  popOut: (thread: Thread) => void;
  /** Selects a thread as clicking its card in the list does. */
  select: (thread: Thread) => void;
  setNewComment: (patch: Partial<Omit<NewCommentDraft, 'anchor'>>) => void;
  saveNew: (resolve: boolean) => void;
  /** Drops the new comment and goes back to the project text. */
  cancelNew: () => void;
  startEdit: (threadId: string, commentId: string) => void;
  setEdit: (patch: Partial<Pick<CommentEdit, 'text' | 'rich'>>) => void;
  saveEdit: () => void;
  cancelEdit: () => void;
  /** Marks a thread read or unread (its icon's highlight). */
  setRead: (threadId: string, isRead: boolean) => void;
  /** Deletes a comment of the user's own; the thread's only comment takes the thread with it. */
  deleteComment: (threadId: string, commentId: string) => void;
};

export type CommentsLive = {
  threads: readonly Thread[];
  drafts: Readonly<Record<string, ReplyDraft>>;
  /** The threads the Comments list shows, in its order. */
  listedIds: readonly string[];
  newComment: NewCommentDraft | undefined;
  /** The comment being edited in place, if one is. */
  edit: CommentEdit | undefined;
  actions: CommentsActions;
};

let live: CommentsLive | undefined;
const listeners = new Set<() => void>();

/** For the Comments bet: replaces what its cards and bar see. */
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
