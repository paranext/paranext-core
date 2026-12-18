/**
 * Who may edit which chapter of the project text, and the edits made to the drafted chapters other
 * than Genesis 1 (whose text lives in the combined editor's `verses`, where the bets read it).
 *
 * Assignments, by the story's role: a translator has Genesis 1 assigned; an administrator may edit
 * every drafted chapter; a consultant and an observer edit nothing.
 */
import { type ClipboardEvent, type ReactNode, useState, useSyncExternalStore } from 'react';
import type { Role } from './combined-design-options';
import { COMBINED_BOOK, COMBINED_CHAPTER, otherDraftedChapter } from './combined-text.data';

/** Whether the current user, in `role`, may edit the chapter's text. */
export function canEditChapter(role: Role, book: string, chapter: number): boolean {
  const isGenesis1 = book === COMBINED_BOOK && chapter === COMBINED_CHAPTER;
  if (role === 'translator') return isGenesis1;
  if (role === 'administrator') return isGenesis1 || !!otherDraftedChapter(book, chapter);
  return false;
}

// Edited verses of the other drafted chapters, by "BOOK chapter:verse", for as long as the story
// runs.
let edits: ReadonlyMap<string, string> = new Map();
const listeners = new Set<() => void>();
const editKey = (book: string, chapter: number, verse: number) => `${book} ${chapter}:${verse}`;

/** Replaces one verse's text in a drafted chapter other than Genesis 1. */
export function setOtherDraftVerse(book: string, chapter: number, verse: number, text: string) {
  edits = new Map(edits).set(editKey(book, chapter, verse), text);
  listeners.forEach((listener) => listener());
}

/** The verses of a drafted chapter other than Genesis 1, with the user's edits. */
export function useOtherDraftVerses(
  book: string,
  chapter: number,
  verses: readonly string[] | undefined,
): readonly string[] | undefined {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => edits,
  );
  return verses?.map((text, index) => current.get(editKey(book, chapter, index + 1)) ?? text);
}

/**
 * A verse's text as typed in its editable element: everything but the controls inside it (a
 * comment's icon button) and spacing collapsed.
 */
function typedText(element: HTMLElement): string {
  const copy = element.cloneNode(true);
  if (!(copy instanceof HTMLElement)) return '';
  copy.querySelectorAll('button, [contenteditable="false"]').forEach((node) => node.remove());
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Whether the caret is at the start (`'start'`) or end (`'end'`) of the element's text. */
function isCaretAt(element: HTMLElement, edge: 'start' | 'end'): boolean {
  const selection = window.getSelection();
  if (!selection?.isCollapsed || !selection.focusNode) return false;
  if (!element.contains(selection.focusNode)) return false;
  const range = document.createRange();
  range.selectNodeContents(element);
  if (edge === 'end') range.setStart(selection.focusNode, selection.focusOffset);
  else range.setEnd(selection.focusNode, selection.focusOffset);
  return range.toString().trim() === '';
}

/**
 * Moves the caret into the editable verse after (`1`) or before (`-1`) this one: to its start going
 * forward, to its end going back. The move is a click on the verse too, so the editor's reference
 * follows it as it does a click. Answers whether there was such a verse.
 */
function moveToAdjacentVerse(element: HTMLElement, by: 1 | -1): boolean {
  const all = [
    ...document.querySelectorAll<HTMLElement>('[data-verse-text][contenteditable="true"]'),
  ];
  const index = all.indexOf(element);
  const target = all[index + by];
  if (!target) return false;
  const verseOf = (candidate: HTMLElement) => candidate.closest('[data-verse]');
  const targetVerse = verseOf(target)?.getAttribute('data-verse');
  target.click();
  // Leaving this verse saves it and the chapter draws afresh, so the caret is placed once that is
  // done, in the target verse as it is then.
  requestAnimationFrame(() => {
    const current = [
      ...document.querySelectorAll<HTMLElement>('[data-verse-text][contenteditable="true"]'),
    ].find((candidate) => verseOf(candidate)?.getAttribute('data-verse') === targetVerse);
    if (!current) return;
    current.focus();
    // The caret goes into the verse's first or last text, not beside a control in it.
    const walker = document.createTreeWalker(current, NodeFilter.SHOW_TEXT, (node) =>
      node.parentElement?.closest('button, [contenteditable="false"]') || !node.textContent?.trim()
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
    );
    const texts: Text[] = [];
    while (walker.nextNode())
      if (walker.currentNode instanceof Text) texts.push(walker.currentNode);
    const range = document.createRange();
    const text = by === 1 ? texts[0] : texts[texts.length - 1];
    if (text) {
      const offset = by === 1 ? 0 : text.data.trimEnd().length;
      range.setStart(text, offset);
      range.collapse(true);
    } else {
      range.selectNodeContents(current);
      range.collapse(by === 1);
    }
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  });
  return true;
}

/**
 * A verse's text, with an insertion point where the user may edit it. The browser edits the text in
 * place while the caret is in it; leaving the verse (or Enter) hands the typed text to `onCommit`
 * and draws the verse afresh from it, so the page never holds text React did not render. Read-only,
 * it is just its children.
 */
export function EditableVerseText({
  isEditable,
  onCommit,
  children,
}: {
  isEditable: boolean;
  onCommit: (text: string) => void;
  children: ReactNode;
}) {
  const [revision, setRevision] = useState(0);
  if (!isEditable) return children;
  const insertPlainText = (event: ClipboardEvent<HTMLSpanElement>) => {
    event.preventDefault();
    const text = event.clipboardData.getData('text/plain').replace(/\s+/g, ' ');
    // The one way to insert text at the caret that the browser's own undo still covers.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    document.execCommand('insertText', false, text);
  };
  return (
    <span
      key={revision}
      role="textbox"
      tabIndex={0}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      data-verse-text
      className="tw:cursor-text tw:outline-none"
      onKeyDown={(event) => {
        const element = event.currentTarget;
        // At a verse's end → goes on into the next verse, and ← at its start back into the one
        // before, as if the verses were one text (mirrored in right-to-left text).
        if (
          (event.key === 'ArrowRight' || event.key === 'ArrowLeft') &&
          !event.shiftKey &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey
        ) {
          const isRtl = getComputedStyle(element).direction === 'rtl';
          const by = (event.key === 'ArrowRight') !== isRtl ? 1 : -1;
          if (isCaretAt(element, by === 1 ? 'end' : 'start') && moveToAdjacentVerse(element, by))
            event.preventDefault();
          return;
        }
        // A verse stays one run of text: Enter ends the edit rather than breaking it.
        if (event.key !== 'Enter') return;
        event.preventDefault();
        element.blur();
      }}
      onPaste={insertPlainText}
      onDrop={(event) => event.preventDefault()}
      onBlur={(event) => {
        const text = typedText(event.currentTarget);
        setRevision((current) => current + 1);
        onCommit(text);
      }}
    >
      {children}
    </span>
  );
}
