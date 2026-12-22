/**
 * Footnotes in the sketch's project text: the ☰ menu's Insert footnote (and Ctrl+T) puts a caller
 * at the caret and opens the app's `FootnoteEditor` on it, as the editor does after inserting a
 * note. Saved, the caller stays in the text, lettered in order through the chapter; it shows the
 * footnote's text on hover and opens the editor again when clicked. Cancelling a new footnote takes
 * its caller out again. Footnotes are held for the story's session; nothing is saved.
 *
 * A footnote is a character-level note, so the structure lock does not stop it: the Simple editor
 * does not block a note insert while its structure is protected either, only while it is
 * read-only.
 */
import type { DeltaOpInsertNoteEmbed } from '@eten-tech-foundation/platform-editor';
import {
  FOOTNOTE_EDITOR_STRING_KEYS,
  FootnoteEditor,
  type FootnoteEditorLocalizedStrings,
  Popover,
  PopoverAnchor,
  PopoverContent,
} from 'platform-bible-react';
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { getLocalizedStrings } from '../../../../.storybook/localization.utils';
import { getEditorViewOptions } from '../../../../extensions/src/platform-scripture-editor/src/editor-view-options.util';
import { selectedTextPlace } from './combined-chapter-editing';
import { markProjectChanged } from './combined-project-changes';
import { type TextDecoration, useCombinedEditor } from './combined-editor.context';

/** The ☰ menu's Insert entries the sketch's project text runs. */
export const INSERT_FOOTNOTE_COMMAND = 'platformScriptureEditor.insertFootnoteAtSelection';
export const INSERT_COMMENT_COMMAND = 'platformScriptureEditor.insertCommentAtSelection';

const STRINGS = {
  footnoteLabel: (caller: string, text: string) =>
    text ? `Footnote ${caller}: ${text}` : `Footnote ${caller}`,
};

/** The footnote editor's strings, in English, as the app loads them. */
const FOOTNOTE_EDITOR_STRINGS: FootnoteEditorLocalizedStrings = getLocalizedStrings([
  ...FOOTNOTE_EDITOR_STRING_KEYS,
]);

/** The Simple editor's own options, which the footnote editor takes its view from. */
const EDITOR_OPTIONS = {
  hasExternalUI: true,
  view: getEditorViewOptions('formatted', false, false),
};

type Footnote = {
  id: string;
  book: string;
  chapter: number;
  verse: number;
  /** The caller's place: a character offset in the verse's text. */
  offset: number;
  noteOp: DeltaOpInsertNoteEmbed;
};

type FootnoteState = {
  footnotes: readonly Footnote[];
  /** The footnote whose editor is open, and whether it was just inserted. */
  editing: { id: string; isNew: boolean } | undefined;
};

let state: FootnoteState = { footnotes: [], editing: undefined };
let nextId = 1;
const listeners = new Set<() => void>();
const setState = (next: FootnoteState) => {
  state = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const useFootnoteState = () => useSyncExternalStore(subscribe, () => state);

/** A new footnote's note: its reference, and empty text to type in. */
function newNoteOp(chapter: number, verse: number): DeltaOpInsertNoteEmbed {
  return {
    insert: {
      note: {
        style: 'f',
        caller: '+',
        contents: {
          ops: [
            {
              insert: `${chapter}:${verse} `,
              attributes: { char: { style: 'fr', closed: 'false' } },
            },
            { insert: ' ', attributes: { char: { style: 'ft', closed: 'false' } } },
          ],
        },
      },
    },
  };
}

/** The footnote's text, without its reference. */
function noteText(noteOp: DeltaOpInsertNoteEmbed): string {
  return (noteOp.insert.note?.contents?.ops ?? [])
    .filter((op) => {
      const char = op.attributes?.char;
      return !(char && typeof char === 'object' && 'style' in char && char.style === 'fr');
    })
    .map((op) => (typeof op.insert === 'string' ? op.insert : ''))
    .join('')
    .trim();
}

/** The verse the caret is in, and the caret's offset in it, when it is in a verse that takes edits. */
function verseInsertPlace(): { verse: number; offset: number } | undefined {
  const place = selectedTextPlace();
  const verse = place?.key.startsWith('verse:') ? Number(place.key.slice('verse:'.length)) : NaN;
  if (!place || Number.isNaN(verse)) return undefined;
  return { verse, offset: place.end };
}

const subscribeToSelection = (listener: () => void) => {
  document.addEventListener('selectionchange', listener);
  return () => document.removeEventListener('selectionchange', listener);
};

/**
 * Whether a footnote can go in where the caret is: in the verses of a chapter the user may edit (a
 * read-only chapter takes no caret). Changes only as the caret moves into or out of those.
 */
export function useCanInsertFootnote(): boolean {
  return useSyncExternalStore(subscribeToSelection, () => !!verseInsertPlace());
}

/** Lowercase letters in order, as the editor's `+` callers are generated: a … z, aa, ab, … */
function callerLetter(index: number): string {
  const letter = String.fromCharCode(97 + (index % 26));
  return index < 26 ? letter : `${callerLetter(Math.floor(index / 26) - 1)}${letter}`;
}

/**
 * Inserts a footnote at the caret in the chapter shown and opens its editor, and does the same for
 * the ☰ menu's Insert footnote and Ctrl+T; draws each footnote's caller in the chapter's verses as
 * a decoration (`verseText` gives the verse's text, to keep a caller within it); and renders the
 * open footnote's editor. Returns the callers.
 */
export function useFootnotes(
  book: string,
  chapter: number,
  verseText: (verse: number) => string,
): readonly TextDecoration[] {
  const { footnotes, editing } = useFootnoteState();
  const { onMainMenuCommand } = useCombinedEditor();
  const placeRef = useRef({ book, chapter });
  placeRef.current = { book, chapter };
  useEffect(() => {
    const insert = () => {
      const place = verseInsertPlace();
      if (!place || state.editing) return false;
      const id = `footnote-${nextId}`;
      nextId += 1;
      const { book: currentBook, chapter: currentChapter } = placeRef.current;
      setState({
        footnotes: [
          ...state.footnotes,
          {
            id,
            book: currentBook,
            chapter: currentChapter,
            verse: place.verse,
            offset: place.offset,
            noteOp: newNoteOp(currentChapter, place.verse),
          },
        ],
        editing: { id, isNew: true },
      });
      return true;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== 't' || !verseInsertPlace()) return;
      event.preventDefault();
      insert();
    };
    document.addEventListener('keydown', onKeyDown);
    const unsubscribe = onMainMenuCommand(INSERT_FOOTNOTE_COMMAND, () => {
      insert();
    });
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      unsubscribe();
    };
  }, [onMainMenuCommand]);
  return useMemo(() => {
    const inChapter = footnotes
      .filter((footnote) => footnote.book === book && footnote.chapter === chapter)
      .sort((a, b) => a.verse - b.verse || a.offset - b.offset);
    return inChapter.map((footnote, index): TextDecoration => {
      const caller = callerLetter(index);
      const isEditing = editing?.id === footnote.id;
      return {
        id: footnote.id,
        chapter,
        verse: footnote.verse,
        text: '',
        start: Math.min(footnote.offset, verseText(footnote.verse).length),
        icon: (
          <sup
            data-footnote-caller={footnote.id}
            className={`tw:font-sans tw:text-xs tw:font-semibold ${isEditing ? 'tw:text-primary' : 'tw:text-[#c4956a]'}`}
          >
            {caller}
          </sup>
        ),
        label: STRINGS.footnoteLabel(caller, noteText(footnote.noteOp)),
        onClick: () => {
          if (!state.editing) setState({ ...state, editing: { id: footnote.id, isNew: false } });
        },
      };
    });
  }, [footnotes, editing, book, chapter, verseText]);
}

/** The open footnote's editor, beside its caller, as the editor's footnote popover. */
export function FootnoteEditorPopover() {
  const { footnotes, editing } = useFootnoteState();
  const {
    location: { book, chapter },
  } = useCombinedEditor();
  const footnote = editing && footnotes.find((candidate) => candidate.id === editing.id);
  const isShown = !!footnote && footnote.book === book && footnote.chapter === chapter;
  // The note ops the editor loads: a new array only for another footnote, which reloads it.
  const noteOps = useMemo(
    () => (footnote ? [footnote.noteOp] : undefined),
    // Only another footnote reloads the editor, not this one's saved changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [footnote?.id],
  );
  // The editor reports its note on every change and once more on Save, right before it closes;
  // Cancel closes it without reporting. A report in the same turn as the close is the Save.
  const latestRef = useRef<{ noteOp: DeltaOpInsertNoteEmbed; isThisTurn: boolean } | undefined>(
    undefined,
  );
  const anchorRef = useRef<{ getBoundingClientRect: () => DOMRect }>({
    getBoundingClientRect: () =>
      document
        .querySelector(`[data-footnote-caller="${state.editing?.id ?? ''}"]`)
        ?.getBoundingClientRect() ?? new DOMRect(),
  });
  if (!isShown || !footnote) return undefined;
  const close = () => {
    const saved = latestRef.current?.isThisTurn ? latestRef.current.noteOp : undefined;
    latestRef.current = undefined;
    const { isNew } = editing ?? { isNew: false };
    let next = state.footnotes;
    if (saved)
      next = next.map((candidate) =>
        candidate.id === footnote.id ? { ...candidate, noteOp: saved } : candidate,
      );
    else if (isNew) next = next.filter((candidate) => candidate.id !== footnote.id);
    setState({ footnotes: next, editing: undefined });
    if (saved) markProjectChanged();
  };
  return (
    <Popover open>
      <PopoverAnchor virtualRef={anchorRef} />
      <PopoverContent className="tw:w-max tw:min-w-96 tw:p-[10px]">
        <FootnoteEditor
          classNameForEditor="scripture-font"
          noteOps={noteOps}
          noteKey={footnote.id}
          onClose={close}
          onChange={([noteOp]) => {
            if (!noteOp) return;
            const latest = { noteOp, isThisTurn: true };
            latestRef.current = latest;
            queueMicrotask(() => {
              latest.isThisTurn = false;
            });
          }}
          scrRef={{ book, chapterNum: chapter, verseNum: footnote.verse }}
          editorOptions={EDITOR_OPTIONS}
          defaultMarkerMenuTrigger="\"
          localizedStrings={FOOTNOTE_EDITOR_STRINGS}
        />
      </PopoverContent>
    </Popover>
  );
}
