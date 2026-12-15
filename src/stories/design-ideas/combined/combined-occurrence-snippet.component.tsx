/**
 * A verse cut down to the words around one occurrence, as an occurrence list shows it: a few words
 * before and after the occurrence, which is marked, with "…" where the verse goes on.
 */

/** Words before and after the occurrence. A word keeps the punctuation attached to it. */
const WORDS_AROUND = 3;
/** Words of a verse with no occurrence to mark, from its start. */
const WORDS_WITHOUT_OCCURRENCE = 2 * WORDS_AROUND + 1;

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
}: {
  text: string;
  start?: number;
  end?: number;
}) {
  if (start === undefined || end === undefined) {
    const { kept, isCut } = firstWords(text, WORDS_WITHOUT_OCCURRENCE - 1);
    return (
      <>
        {kept}
        {isCut && ELLIPSIS}
      </>
    );
  }
  const before = lastWords(text.slice(0, start), WORDS_AROUND);
  const after = firstWords(text.slice(end), WORDS_AROUND);
  return (
    <>
      {before.isCut && ELLIPSIS}
      {before.kept}
      <mark className="tw:rounded-sm tw:bg-yellow-200 tw:px-0.5 tw:text-inherit tw:dark:bg-yellow-700/60">
        {text.slice(start, end)}
      </mark>
      {after.kept}
      {after.isCut && ELLIPSIS}
    </>
  );
}
