// Reads back the "Extensions packed from other repositories" section that `render.ts` writes, so
// `npm run audit:shipped` can audit the packages a downstream product's extension zips bundle.
//
// Strict by design: a listing read only in part would be audited in part and could still read as
// clean, so anything this reader does not recognize is an error rather than something to skip.
import { npmKey } from './compare';
import {
  EXTERNAL_EXTENSIONS_HEADING,
  NOT_ITEMIZED_SENTENCE,
  externalListingHeading,
  externalListingRowsParagraph,
} from './render';
import type { ExternalExtensionListing, NpmRow } from './types';

/**
 * What the section records: each checkout's listing (whose `packages` may be empty), and the zips
 * it marks not itemized.
 */
export interface ExternalExtensionsSection {
  listings: ExternalExtensionListing[];
  notItemized: string[];
}

const LISTING_HEADING = /^### (.+) \(built in (.+)\)$/;
const ROWS_PARAGRAPH =
  /^(?:Its|Their) bundled npm packages, listed under "npm production dependencies" below, include (.*)\.$/;
const ROW = /^`([^`]+)`$/;

/** Undoes `inlineText`'s backslash escapes. */
const unescapeInline = (value: string) => value.replace(/\\(.)/g, '$1');

/** The first value that occurs twice, if any. */
const firstRepeat = (values: string[]) =>
  values.find((value, index) => values.indexOf(value) !== index);

/**
 * Splits `joinNames` output (`a`, `a and b`, `a, b and c`) back into its names.
 *
 * A name that itself contains `, ` or a spaced `and` is split too; the zips are folder names, which
 * hold neither.
 */
function splitNames(joined: string): string[] {
  const lastAnd = joined.lastIndexOf(' and ');
  if (lastAnd < 0) return [joined];

  return [...joined.slice(0, lastAnd).split(', '), joined.slice(lastAnd + ' and '.length)];
}

/** Splits `name@version` at its last `@`, so a scoped name keeps its own. */
function splitRow(row: string): NpmRow {
  const at = row.lastIndexOf('@');
  if (at <= 0 || at === row.length - 1) throw new Error(`\`${row}\` is not a name@version row`);
  return { name: row.slice(0, at), version: row.slice(at + 1) };
}

function readListing(heading: string, rowsParagraph: string | undefined): ExternalExtensionListing {
  const headingMatch = LISTING_HEADING.exec(heading);
  if (!headingMatch) throw new Error(`"${heading}" is neither a listing nor a not-itemized zip`);
  if (rowsParagraph === undefined) throw new Error(`"${heading}" has no paragraph of packages`);
  const rowsMatch = ROWS_PARAGRAPH.exec(rowsParagraph);
  if (!rowsMatch) throw new Error(`the paragraph under "${heading}" is not its list of packages`);

  const extensions = splitNames(headingMatch[1]).map(unescapeInline);
  const checkoutName = unescapeInline(headingMatch[2]);
  const packages = (rowsMatch[1] ? rowsMatch[1].split(', ') : []).map((cell) => {
    const rowMatch = ROW.exec(cell);
    if (!rowMatch) throw new Error(`"${cell}" under "${heading}" is not a backticked row`);
    return splitRow(rowMatch[1]);
  });
  const repeated = firstRepeat(packages.map(npmKey));
  if (repeated) throw new Error(`"${heading}" lists ${repeated} twice`);

  // Rendering what was read must give back the exact lines, or the reading was not what the
  // renderer meant: a name the escapes made ambiguous, or `Its` with two zips.
  if (
    externalListingHeading(extensions, checkoutName) !== heading ||
    externalListingRowsParagraph(extensions.length, packages) !== rowsParagraph
  )
    throw new Error(`"${heading}" does not read back as the renderer writes a listing`);
  return { checkoutName, extensions, packages };
}

/** Whether a line is one this section alone writes: a listing's rows or a not-itemized zip's. */
const isSectionLine = (line: string) =>
  ROWS_PARAGRAPH.test(line) || line.startsWith(`${NOT_ITEMIZED_SENTENCE} `);

/**
 * Reads the listings and not-itemized zips from a notices document.
 *
 * Under a listing's heading, only the first paragraph is read: the paragraphs after it are each
 * extension's policy reason, reproduced verbatim, so a backticked `name@version` in one is prose
 * and not a row.
 *
 * @returns `undefined` when the document has no such section.
 * @throws When the section holds anything this reader does not recognize, or when a line only this
 *   section writes appears after it: a reason holding a `#` or `##` heading ends the section early,
 *   and the zips after that heading would otherwise go unread.
 */
export function readExternalExtensionsSection(
  markdown: string,
): ExternalExtensionsSection | undefined {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const start = lines.indexOf(EXTERNAL_EXTENSIONS_HEADING);
  if (start < 0) return undefined;

  if (lines.indexOf(EXTERNAL_EXTENSIONS_HEADING, start + 1) >= 0)
    throw new Error(`the document has more than one "${EXTERNAL_EXTENSIONS_HEADING}" section`);
  const next = lines.findIndex((line, index) => index > start && /^#{1,2} /.test(line));
  const section = lines.slice(start + 1, next < 0 ? undefined : next);
  if (next >= 0) {
    const stray = lines.slice(next).find(isSectionLine);
    if (stray)
      throw new Error(
        `the "${EXTERNAL_EXTENSIONS_HEADING}" section ends at "${lines[next]}", but a zip's ` +
          `paragraph follows it: "${stray.slice(0, 80)}"`,
      );
  }

  // Each `###` heading starts a block; the lines before the first one are the section's prose.
  const blocks: { heading: string; paragraphs: string[] }[] = [];
  let paragraph: string[] = [];
  const endParagraph = () => {
    if (paragraph.length && blocks.length)
      blocks[blocks.length - 1].paragraphs.push(paragraph.join('\n'));
    paragraph = [];
  };
  section.forEach((line) => {
    if (line.startsWith('### ')) {
      endParagraph();
      blocks.push({ heading: line, paragraphs: [] });
    } else if (line.trim() === '') endParagraph();
    else paragraph.push(line);
  });
  endParagraph();
  if (!blocks.length) throw new Error(`the "${EXTERNAL_EXTENSIONS_HEADING}" section names no zip`);

  const result: ExternalExtensionsSection = { listings: [], notItemized: [] };
  blocks.forEach(({ heading, paragraphs }) => {
    // A not-itemized heading is the zip's name as the policy spells it, written without escapes.
    if (paragraphs[0]?.startsWith(`${NOT_ITEMIZED_SENTENCE} `))
      result.notItemized.push(heading.slice('### '.length));
    else result.listings.push(readListing(heading, paragraphs[0]));
  });

  const repeatedZip = firstRepeat([
    ...result.notItemized,
    ...result.listings.flatMap((l) => l.extensions),
  ]);
  if (repeatedZip) throw new Error(`the section names the zip ${repeatedZip} more than once`);
  const repeatedCheckout = firstRepeat(result.listings.map((l) => l.checkoutName));
  if (repeatedCheckout)
    throw new Error(`the section has more than one listing for ${repeatedCheckout}`);
  return result;
}
