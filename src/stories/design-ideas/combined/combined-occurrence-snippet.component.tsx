/**
 * A verse cut down to the words around one occurrence, as an occurrence list shows it: a few words
 * before and after the occurrence, which is marked, with "…" where the verse goes on.
 */
import { HIGHLIGHT_MARK_CLASS_NAME } from './combined-highlight-mark';

/**
 * Words before and after the occurrence, unless a list asks for another number. A word keeps the
 * punctuation attached to it.
 */
const WORDS_AROUND = 3;

const ELLIPSIS = '…';

/**
 * The last `count` words of `text`. When the text runs straight into the occurrence (no space
 * before it), its last run of characters belongs to the occurrence's word and does not count.
 */
function lastWords(text: string, count: number): { kept: string; isCut: boolean } {
  const words = text.match(/\S+\s*/g) ?? [];
  const take = count + (/\s$/.test(text) || text === '' ? 0 : 1);
  if (words.length <= take) return { kept: text, isCut: false };
  return { kept: words.slice(-take).join(''), isCut: true };
}

/** The first `count` words of `text`, the same way round as {@link lastWords}. */
function firstWords(text: string, count: number): { kept: string; isCut: boolean } {
  const words = text.match(/\s*\S+/g) ?? [];
  const take = count + (/^\s/.test(text) || text === '' ? 0 : 1);
  if (words.length <= take) return { kept: text, isCut: false };
  return { kept: words.slice(0, take).join(''), isCut: true };
}

/**
 * The verse `text` around the occurrence at `start`–`end`, which is marked; without an occurrence,
 * the verse's first words.
 */
export function OccurrenceSnippet({
  text,
  start,
  end,
  wordsAround = WORDS_AROUND,
  isWordOnly = false,
}: {
  text: string;
  start?: number;
  end?: number;
  /** Words kept before and after the occurrence; without one, the verse's first words. */
  wordsAround?: number;
  /** Whether only the occurrence's own words show, marked, with none around them. */
  isWordOnly?: boolean;
}) {
  if (start === undefined || end === undefined) {
    // As many words as an occurrence with the words around it.
    const { kept, isCut } = firstWords(text, 2 * wordsAround);
    return (
      <>
        {kept}
        {isCut && ELLIPSIS}
      </>
    );
  }
  if (isWordOnly)
    return (
      <mark className={`tw:rounded-sm tw:px-0.5 ${HIGHLIGHT_MARK_CLASS_NAME}`}>
        {text.slice(start, end)}
      </mark>
    );
  const before = lastWords(text.slice(0, start), wordsAround);
  const after = firstWords(text.slice(end), wordsAround);
  return (
    <>
      {before.isCut && ELLIPSIS}
      {before.kept}
      <mark className={`tw:rounded-sm tw:px-0.5 ${HIGHLIGHT_MARK_CLASS_NAME}`}>
        {text.slice(start, end)}
      </mark>
      {after.kept}
      {after.isCut && ELLIPSIS}
    </>
  );
}
