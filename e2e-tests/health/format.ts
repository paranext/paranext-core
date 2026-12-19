/** Small helpers the health tooling's modules share: names, dates and text for GitHub Markdown. */
import { KEY_SEPARATOR, specFileOfKey, titleOfKey } from './run-record';

export const shortSha = (sha: string) => sha.slice(0, 7);

/** The date part of an ISO time. */
export const day = (iso: string) => iso.slice(0, 10);

/** The file name of a spec path. */
export const specName = (file: string) => file.split('/').pop() ?? file;

/** A test as `<spec file name>: <its own title>`, without the titles of its `describe` blocks. */
export const testLabel = (key: string) =>
  `${specName(specFileOfKey(key))}: ${titleOfKey(key).split(KEY_SEPARATOR).pop()}`;

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole days from one ISO time to another, never below zero. */
export const daysBetween = (fromIso: string, toIso: string) =>
  Math.max(0, Math.round((Date.parse(toIso) - Date.parse(fromIso)) / MS_PER_DAY));

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && !!value;

/** The pull request number a commit title ends with: `Fix Find (#12)`. */
export const PULL_REQUEST_IN_TITLE = /\(#(\d+)\)\s*$/;

/**
 * Text that came from a commit, a test title, an error or a person, as a code span. GitHub reads
 * `@name` as a mention and `#12` as a reference anywhere else in an issue or README, and such text
 * is full of both (a commit titled "Bump `@types/node`", "fixes #123"); inside a code span it stays
 * text. A backtick would end the span, so it is shown as an apostrophe, and a line break would end
 * the line the span sits in, so any run of line breaks and the space around them becomes one
 * space.
 */
export const code = (text: string) =>
  `\`${text.replace(/`/g, "'").replace(/\s*[\r\n]+\s*/g, ' ')}\``;

/**
 * Text for a Markdown table cell: a `|` would end the cell and a table has no way to keep one
 * inside a code span that does not also change what a backslash means, so it is shown as `¦`.
 */
const forCell = (text: string) => text.replace(/\|/g, '¦');

/** {@link code} for a table cell. */
export const cellCode = (text: string) => code(forCell(text));

/** Plain text for a table cell; a line break would end the row, so it becomes a space. */
export const cellText = (text: string) => forCell(text).replace(/\s*[\r\n]+\s*/g, ' ');
