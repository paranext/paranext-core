/**
 * Who may edit which chapter of the project text, and the edits made to the drafted chapters other
 * than Genesis 1 (whose text lives in the combined editor's `verses`, where the bets read it).
 *
 * Assignments, by the story's role: a translator has Genesis 1 assigned; an administrator may edit
 * every drafted chapter; a consultant and an observer edit nothing.
 */
import {
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { Role } from './combined-design-options';
import { markProjectChanged } from './combined-project-changes';
import { COMBINED_BOOK, COMBINED_CHAPTER, otherDraftedChapter } from './combined-text.data';

/** Whether the current user, in `role`, may edit the chapter's text. */
export function canEditChapter(role: Role, book: string, chapter: number): boolean {
  const isGenesis1 = book === COMBINED_BOOK && chapter === COMBINED_CHAPTER;
  if (role === 'translator') return isGenesis1;
  if (role === 'administrator') return isGenesis1 || !!otherDraftedChapter(book, chapter);
  return false;
}

// Edited text, for as long as the story runs: the verses of the drafted chapters other than
// Genesis 1, by "BOOK chapter:verse", and every drafted chapter's headings, by
// "BOOK chapter:heading:index", and book titles, by "BOOK:title".
let edits: ReadonlyMap<string, string> = new Map();
const listeners = new Set<() => void>();
const editKey = (book: string, chapter: number, verse: number) => `${book} ${chapter}:${verse}`;

/** Replaces one verse's text in a drafted chapter other than Genesis 1. */
export function setOtherDraftVerse(book: string, chapter: number, verse: number, text: string) {
  edits = new Map(edits).set(editKey(book, chapter, verse), text);
  listeners.forEach((listener) => listener());
  markProjectChanged();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The verses of a drafted chapter other than Genesis 1, with the user's edits. */
export function useOtherDraftVerses(
  book: string,
  chapter: number,
  verses: readonly string[] | undefined,
): readonly string[] | undefined {
  const current = useSyncExternalStore(subscribe, () => edits);
  return verses?.map((text, index) => current.get(editKey(book, chapter, index + 1)) ?? text);
}

/** The edit key of a chapter's heading, by its index among the chapter's paragraphs. */
export const headingEditKey = (book: string, chapter: number, paragraphIndex: number) =>
  `${book} ${chapter}:heading:${paragraphIndex}`;
/** The edit key of a book's title, the heading over its text. */
export const titleEditKey = (book: string) => `${book}:title`;

/** Replaces a heading's or a book title's text, by its edit key. */
export function setHeadingText(key: string, text: string) {
  edits = new Map(edits).set(key, text);
  listeners.forEach((listener) => listener());
  markProjectChanged();
}

/** A heading's or a book title's text, by its edit key: the user's edit, or `text` unedited. */
export function useHeadingTexts(): (key: string, text: string) => string {
  const current = useSyncExternalStore(subscribe, () => edits);
  return (key, text) => current.get(key) ?? text;
}

/** The editable text runs of the chapter on screen, verses and headings, in reading order. */
const EDITABLE_SELECTOR = '[data-editable-text][contenteditable="true"]';

const editableTexts = () => [...document.querySelectorAll<HTMLElement>(EDITABLE_SELECTOR)];

/** The editable text run holding a DOM node, if any. */
export function editableTextOf(node: Node | null | undefined): HTMLElement | undefined {
  const element = node instanceof Element ? node : node?.parentElement;
  return element?.closest<HTMLElement>(EDITABLE_SELECTOR) ?? undefined;
}

/** Text nodes of an editable run that are its text: not inside a control (a comment's icon). */
function textNodesOf(element: HTMLElement): Text[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, (node) =>
    node.parentElement?.closest('button, [contenteditable="false"]')
      ? NodeFilter.FILTER_REJECT
      : NodeFilter.FILTER_ACCEPT,
  );
  const texts: Text[] = [];
  while (walker.nextNode()) if (walker.currentNode instanceof Text) texts.push(walker.currentNode);
  return texts;
}

/**
 * A text run's text as typed: everything but the controls inside it (a comment's icon button), with
 * spacing collapsed.
 */
function typedText(element: HTMLElement): string {
  return textNodesOf(element)
    .map((node) => node.data)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/** How many characters of the run's text come before a DOM position in it. */
function characterOffset(element: HTMLElement, node: Node, offset: number): number {
  const point = document.createRange();
  point.setStart(node, offset);
  point.collapse(true);
  return textNodesOf(element).reduce((count, text) => {
    if (text === node) return count + offset;
    // A text ending at or before the position counts whole.
    return point.comparePoint(text, text.length) <= 0 ? count + text.length : count;
  }, 0);
}

/** The DOM position `characters` into the run's text, clamped to its ends. */
function positionAt(element: HTMLElement, characters: number): { node: Node; offset: number } {
  const texts = textNodesOf(element);
  let left = Math.max(0, characters);
  const holder = texts.find((text) => {
    if (left <= text.length) return true;
    left -= text.length;
    return false;
  });
  if (holder) return { node: holder, offset: left };
  const last = texts[texts.length - 1];
  if (last) return { node: last, offset: last.data.trimEnd().length };
  return { node: element, offset: element.childNodes.length };
}

/** The length of a run's text, without trailing spacing. */
const textLength = (element: HTMLElement) =>
  textNodesOf(element)
    .map((node) => node.data)
    .join('')
    .trimEnd().length;

/** A place in the chapter's text that survives the run being drawn afresh: its key and offset. */
export type TextPlace = { key: string; start: number; end: number };

/** The current selection as a {@link TextPlace}, if it lies inside one editable run. */
export function selectedTextPlace(): TextPlace | undefined {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.anchorNode || !selection.focusNode)
    return undefined;
  const element = editableTextOf(selection.anchorNode);
  if (!element || element !== editableTextOf(selection.focusNode)) return undefined;
  const key = element.dataset.editableText;
  if (!key) return undefined;
  const range = selection.getRangeAt(0);
  return {
    key,
    start: characterOffset(element, range.startContainer, range.startOffset),
    end: characterOffset(element, range.endContainer, range.endOffset),
  };
}

/** The DOM range of a {@link TextPlace}, in the run on screen now. */
export function rangeOfTextPlace(place: TextPlace): Range | undefined {
  const element = editableTexts().find((candidate) => candidate.dataset.editableText === place.key);
  if (!element) return undefined;
  const start = positionAt(element, place.start);
  const end = positionAt(element, place.end);
  const range = document.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);
  return range;
}

/** Focuses the run of a {@link TextPlace} and selects it. */
export function selectTextPlace(place: TextPlace) {
  const range = rangeOfTextPlace(place);
  if (!range) return;
  editableTextOf(range.startContainer)?.focus({ preventScroll: true });
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/**
 * The text selected in one editable run, while there is a selection that is not just a caret, or
 * also the caret's place when `isCaretIncluded`. While `isHeld`, it keeps the selection it had, so
 * a menu that takes the focus can still act on it.
 */
export function useSelectedTextPlace(
  isHeld: boolean,
  isCaretIncluded = false,
): TextPlace | undefined {
  const [place, setPlace] = useState<TextPlace>();
  useEffect(() => {
    if (isHeld) return undefined;
    const update = () => {
      const next = selectedTextPlace();
      setPlace(next && (isCaretIncluded || next.start !== next.end) ? next : undefined);
    };
    update();
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, [isHeld, isCaretIncluded]);
  return place;
}

/** The name of the highlight that shows a held selection while the focus is elsewhere. */
const HELD_SELECTION_HIGHLIGHT = 'combined-held-selection';

/**
 * Paints a selection as selected while the focus is elsewhere (a menu acting on it), or stops
 * painting it (`undefined`).
 */
export function paintHeldSelection(place: TextPlace | undefined) {
  if (typeof CSS === 'undefined' || !('highlights' in CSS)) return;
  const range = place && rangeOfTextPlace(place);
  if (range) CSS.highlights.set(HELD_SELECTION_HIGHLIGHT, new Highlight(range));
  else CSS.highlights.delete(HELD_SELECTION_HIGHLIGHT);
}

/** The style of {@link paintHeldSelection}'s highlight; render it once on the page. */
export const HELD_SELECTION_STYLE = `::highlight(${HELD_SELECTION_HIGHLIGHT}) { background-color: Highlight; color: HighlightText; }`;

/**
 * Puts the caret `characters` into a run (`'end'` for its end). Moving into another run is a click
 * on it too, so the editor's reference follows the caret as it does a click; the caret is placed
 * once the run it leaves is saved and drawn afresh.
 */
function moveCaret(from: HTMLElement, to: HTMLElement, characters: number | 'end') {
  const key = to.dataset.editableText;
  if (!key) return;
  const at = characters === 'end' ? textLength(to) : characters;
  if (to === from) {
    selectTextPlace({ key, start: at, end: at });
    return;
  }
  to.click();
  requestAnimationFrame(() => {
    selectTextPlace({ key, start: at, end: at });
    rangeOfTextPlace({ key, start: at, end: at })?.startContainer.parentElement?.scrollIntoView({
      block: 'nearest',
    });
  });
}

/** Whether the caret is at the start (`'start'`) or end (`'end'`) of the run's text. */
function isCaretAt(element: HTMLElement, edge: 'start' | 'end'): boolean {
  const selection = window.getSelection();
  if (!selection?.isCollapsed || !selection.focusNode) return false;
  if (!element.contains(selection.focusNode)) return false;
  const at = characterOffset(element, selection.focusNode, selection.focusOffset);
  return edge === 'start' ? at === 0 : at >= textLength(element);
}

/** The caret's box on screen, or the run's first box when the caret has none of its own. */
function caretBox(element: HTMLElement): DOMRect | undefined {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return undefined;
  const range = selection.getRangeAt(0).cloneRange();
  range.collapse(selection.isCollapsed);
  const box = range.getClientRects()[0];
  if (box && box.height > 0) return box;
  return element.getClientRects()[0];
}

/** The DOM position under a point on screen, as the browser would put the caret there. */
function caretFromPoint(x: number, y: number): { node: Node; offset: number } | undefined {
  const position = document.caretPositionFromPoint(x, y);
  return position ? { node: position.offsetNode, offset: position.offset } : undefined;
}

// The horizontal place ↑ and ↓ keep going through lines, and the caret it was kept for.
let goal: { x: number; place: TextPlace } | undefined;

/** How far ↑ and ↓ look for the next line of text, past cards and paragraph gaps, in pixels. */
const LINE_SEARCH_PX = 800;

/**
 * Moves the caret to the line below (`1`) or above (`-1`), across verses, paragraphs and headings,
 * keeping its horizontal place. Answers whether there was such a line.
 */
function moveCaretByLine(from: HTMLElement, by: 1 | -1): boolean {
  const box = caretBox(from);
  if (!box) return false;
  const here = selectedTextPlace();
  const x =
    goal && here && goal.place.key === here.key && goal.place.start === here.start
      ? goal.x
      : box.left;
  const middle = (box.top + box.bottom) / 2;
  const boxes = editableTexts().flatMap((element) =>
    [...element.getClientRects()].map((rect) => ({ element, rect })),
  );
  // The nearest line past this one, then the box on it nearest the horizontal place.
  const beyond = boxes.filter(({ rect }) =>
    by === 1
      ? rect.top > middle && rect.top - box.bottom < LINE_SEARCH_PX
      : rect.bottom < middle && box.top - rect.bottom < LINE_SEARCH_PX,
  );
  if (beyond.length === 0) return false;
  const lineEdge =
    by === 1
      ? Math.min(...beyond.map(({ rect }) => rect.top))
      : Math.max(...beyond.map(({ rect }) => rect.bottom));
  const line = beyond.filter(({ rect }) =>
    by === 1 ? rect.top < lineEdge + rect.height / 2 : rect.bottom > lineEdge - rect.height / 2,
  );
  const distance = (rect: DOMRect) => (x < rect.left ? rect.left - x : Math.max(0, x - rect.right));
  const nearest = line.reduce((best, candidate) =>
    distance(candidate.rect) < distance(best.rect) ? candidate : best,
  );
  // The point must be on screen for the browser to answer it.
  let { rect } = nearest;
  if (rect.top < 0 || rect.bottom > window.innerHeight) {
    nearest.element.scrollIntoView({ block: 'nearest' });
    const index = [...nearest.element.getClientRects()].findIndex(
      (candidate) =>
        Math.abs(candidate.left - rect.left) < 1 && Math.abs(candidate.width - rect.width) < 1,
    );
    rect = nearest.element.getClientRects()[Math.max(0, index)] ?? rect;
  }
  const pointX = Math.min(Math.max(x, rect.left + 1), rect.right - 1);
  const point = caretFromPoint(pointX, (rect.top + rect.bottom) / 2);
  const characters =
    point && nearest.element.contains(point.node)
      ? characterOffset(nearest.element, point.node, point.offset)
      : 0;
  const key = nearest.element.dataset.editableText;
  moveCaret(from, nearest.element, characters);
  if (key) goal = { x, place: { key, start: characters, end: characters } };
  return true;
}

/**
 * The caret keys that move through the chapter as one text: ← at a run's start goes to the end of
 * the run before and → at its end to the start of the next (mirrored in right-to-left text); ↑ and
 * ↓ go to the line above or below, keeping their place across the line. Backspace at a run's start
 * and Delete at its end do nothing, so verses and headings never join.
 */
function handleCaretKeys(event: KeyboardEvent<HTMLElement>) {
  const element = event.currentTarget;
  const isPlain = !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
  if (!isPlain) return;
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') goal = undefined;
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    const isRtl = getComputedStyle(element).direction === 'rtl';
    const by = (event.key === 'ArrowRight') !== isRtl ? 1 : -1;
    if (!isCaretAt(element, by === 1 ? 'end' : 'start')) return;
    const all = editableTexts();
    const target = all[all.indexOf(element) + by];
    event.preventDefault();
    if (target) moveCaret(element, target, by === 1 ? 0 : 'end');
    return;
  }
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    moveCaretByLine(element, event.key === 'ArrowDown' ? 1 : -1);
    return;
  }
  if (
    (event.key === 'Backspace' && isCaretAt(element, 'start')) ||
    (event.key === 'Delete' && isCaretAt(element, 'end'))
  )
    event.preventDefault();
}

/**
 * A run of the chapter's text, a verse's or a heading's, with an insertion point where the user may
 * edit it. The browser edits the text in place while the caret is in it; leaving the run (or Enter)
 * hands the typed text to `onCommit` and, once it was typed in, draws the run afresh from it, so
 * the page never holds text React did not render. Read-only, it is just its children.
 */
export function EditableText({
  isEditable,
  editKey: key,
  onCommit,
  children,
}: {
  isEditable: boolean;
  /** Names the run among the chapter's, e.g. `verse:3`, so the caret can find it again. */
  editKey: string;
  onCommit: (text: string) => void;
  children: ReactNode;
}) {
  const [revision, setRevision] = useState(0);
  const isTypedIn = useRef(false);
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
      data-editable-text={key}
      className="tw:cursor-text tw:outline-none"
      // The page's focus ring (`:focus-visible` in platform-bible-react's editor-overrides.css, a
      // box-shadow) would box the verse being typed in; the current verse is marked by its number's
      // pill and its paragraph's ring instead. Inline, as that rule outranks a class.
      style={{ boxShadow: 'none' }}
      onKeyDown={(event) => {
        // A run stays one run of text: Enter ends the edit rather than breaking it.
        if (event.key === 'Enter') {
          event.preventDefault();
          event.currentTarget.blur();
          return;
        }
        handleCaretKeys(event);
      }}
      onInput={() => {
        isTypedIn.current = true;
      }}
      onPaste={insertPlainText}
      onDrop={(event) => event.preventDefault()}
      onBlur={(event) => {
        if (!isTypedIn.current) return;
        isTypedIn.current = false;
        const text = typedText(event.currentTarget);
        setRevision((current) => current + 1);
        onCommit(text);
      }}
    >
      {children}
    </span>
  );
}

/**
 * The edit key of the heading (`title` or `heading:<index>`) in `container` that holds the
 * insertion point, while one does: set as the focus goes into a heading, ended as it goes into a
 * verse or as `verse` changes (the editor moving to another verse).
 */
export function useCaretHeading(container: HTMLElement | null, verse: number): string | undefined {
  const [key, setKey] = useState<string>();
  useEffect(() => setKey(undefined), [verse]);
  useEffect(() => {
    if (!container) return undefined;
    const onFocusIn = (event: FocusEvent) => {
      const run = event.target instanceof Node ? editableTextOf(event.target) : undefined;
      const runKey = run?.dataset.editableText;
      if (!runKey) return;
      setKey(runKey.startsWith('verse:') ? undefined : runKey);
    };
    container.addEventListener('focusin', onFocusIn);
    return () => container.removeEventListener('focusin', onFocusIn);
  }, [container]);
  return key;
}
