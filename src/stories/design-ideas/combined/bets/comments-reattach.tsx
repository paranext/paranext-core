/**
 * Reattach comment: the thread's verse as words to click (or drag across) for the comment's new
 * location, with "Show whole chapter" for a location in another verse. Only Genesis 1 has text.
 */
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from 'platform-bible-react';
import { useMemo, useRef, useState } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import type { CommentAnchor } from './comments-live.store';
import { WithReason } from './comments-thread';

const STRINGS = {
  title: 'Reattach comment',
  description:
    'Click on a word to mark the new location of the comment. If you want to select multiple words, click and drag the mouse.',
  showWholeChapter: 'Show whole chapter',
  cancel: 'Cancel',
  ok: 'OK',
  pickWord: 'Click on a word to mark the new location of the comment.',
  wholeChapterShown: 'The whole chapter is already shown.',
};

type Piece = { text: string; start: number; isWord: boolean };

function piecesOf(text: string): Piece[] {
  const pieces: Piece[] = [];
  const pattern = /([\p{L}\p{M}\p{N}’'-]+)|([^\p{L}\p{M}\p{N}’'-]+)/gu;
  let match = pattern.exec(text);
  while (match) {
    pieces.push({ text: match[0], start: match.index, isWord: !!match[1] });
    match = pattern.exec(text);
  }
  return pieces;
}

/** Words `from` to `to` (either order) of a verse, by their index among its words. */
type WordSelection = { verse: number; from: number; to: number };

export function ReattachDialog({
  chapter,
  verse,
  onReattach,
  onClose,
}: {
  chapter: number;
  verse: number;
  onReattach: (anchor: CommentAnchor) => void;
  onClose: () => void;
}) {
  const { verses } = useCombinedEditor();
  const [isWholeChapter, setIsWholeChapter] = useState(false);
  const [selection, setSelection] = useState<WordSelection>();
  const isDraggingRef = useRef(false);
  const shown = isWholeChapter ? verses.map((_, index) => index + 1) : [verse];

  const anchor = useMemo((): CommentAnchor | undefined => {
    if (!selection) return undefined;
    const text = verses[selection.verse - 1] ?? '';
    const words = piecesOf(text).filter((piece) => piece.isWord);
    const first = words[Math.min(selection.from, selection.to)];
    const last = words[Math.max(selection.from, selection.to)];
    if (!first || !last) return undefined;
    return {
      chapter,
      verse: selection.verse,
      start: first.start,
      text: text.slice(first.start, last.start + last.text.length),
    };
  }, [selection, verses, chapter]);

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        className="tw:sm:max-w-lg"
        onMouseUp={() => {
          isDraggingRef.current = false;
        }}
      >
        <DialogHeader>
          <DialogTitle>{STRINGS.title}</DialogTitle>
          <DialogDescription>{STRINGS.description}</DialogDescription>
        </DialogHeader>
        <div className="tw:max-h-64 tw:space-y-1 tw:overflow-auto tw:rounded-md tw:border tw:p-3 tw:font-serif tw:leading-7 tw:select-none">
          {shown.map((verseNumber) => {
            let wordIndex = -1;
            return (
              <p key={verseNumber}>
                <sup className="tw:me-1 tw:text-xs tw:text-muted-foreground">{verseNumber}</sup>
                {piecesOf(verses[verseNumber - 1] ?? '').map((piece) => {
                  if (!piece.isWord) return <span key={piece.start}>{piece.text}</span>;
                  wordIndex += 1;
                  const index = wordIndex;
                  const isSelected =
                    !!selection &&
                    selection.verse === verseNumber &&
                    index >= Math.min(selection.from, selection.to) &&
                    index <= Math.max(selection.from, selection.to);
                  return (
                    // Words are picked with the mouse, as in Paratext; the OK button needs one.
                    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
                    <span
                      key={piece.start}
                      className={`tw:cursor-pointer tw:rounded-sm ${isSelected ? 'tw:bg-primary tw:text-primary-foreground' : 'tw:hover:bg-muted'}`}
                      onMouseDown={() => {
                        isDraggingRef.current = true;
                        setSelection({ verse: verseNumber, from: index, to: index });
                      }}
                      onMouseEnter={() => {
                        if (isDraggingRef.current && selection?.verse === verseNumber)
                          setSelection({ ...selection, to: index });
                      }}
                    >
                      {piece.text}
                    </span>
                  );
                })}
              </p>
            );
          })}
        </div>
        <DialogFooter className="tw:sm:justify-between">
          <WithReason reason={isWholeChapter ? STRINGS.wholeChapterShown : undefined}>
            <Button
              variant="outline"
              disabled={isWholeChapter}
              onClick={() => setIsWholeChapter(true)}
            >
              {STRINGS.showWholeChapter}
            </Button>
          </WithReason>
          <div className="tw:flex tw:gap-2">
            <Button variant="outline" onClick={onClose}>
              {STRINGS.cancel}
            </Button>
            <WithReason reason={anchor ? undefined : STRINGS.pickWord}>
              <Button disabled={!anchor} onClick={() => anchor && onReattach(anchor)}>
                {STRINGS.ok}
              </Button>
            </WithReason>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
