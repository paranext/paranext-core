import type { LibraryOccurrence } from 'platform-lexical-tools';
import { Canon } from '@sillsdev/scripture';

/** Inline styles a Handbook article's paragraphs use */
export type ArticleStyle = 'i' | 'b' | 'u' | 'sup' | 'a';

/** A piece of a Handbook article's paragraph, ready to display */
export type ArticleNode =
  | { kind: 'text'; text: string }
  | { kind: 'style'; style: ArticleStyle; children: ArticleNode[] }
  /** A verse, or a range of verses ending at `last` */
  | { kind: 'scripture'; first: LibraryOccurrence; last?: LibraryOccurrence }
  | { kind: 'articleLink'; handbook: string; articleKey: string; children: ArticleNode[] }
  | { kind: 'image'; imageId: string }
  /** A run of Hebrew (`hbo`) or Greek (`grc`), from the Textual notes package's `<heb>`, `<grk>` */
  | { kind: 'language'; language: 'hbo' | 'grc'; children: ArticleNode[] };

const STYLES = new Set<string>(['i', 'b', 'u', 'sup', 'a']);

/**
 * The package's markup tokens: an opening tag with its attributes, a closing tag, or a self-closing
 * `<img id="…"/>`. Anything else is text.
 */
const TAG_REGEX = /<(\/?)([a-z]+)((?:\s+[a-z]+="[^"]*")*)\s*(\/?)>/g;
const ATTRIBUTE_REGEX = /([a-z]+)="([^"]*)"/g;

const ENTITIES: { [entity: string]: string } = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(?:amp|lt|gt|quot|apos);/g, (entity) => ENTITIES[entity]);
}

/**
 * Reads a 14-digit MARBLE word id (3-digit book number, chapter, verse, then the word) as the verse
 * it is in.
 *
 * @returns The verse, or `undefined` if the id is malformed or names no book
 */
export function wordIdToOccurrence(wordId: string): LibraryOccurrence | undefined {
  if (!/^\d{14}$/.test(wordId)) return undefined;
  const book = Canon.bookNumberToId(parseInt(wordId.slice(0, 3), 10), '');
  if (!book) return undefined;
  return {
    book,
    chapter: parseInt(wordId.slice(3, 6), 10),
    verse: parseInt(wordId.slice(6, 9), 10),
  };
}

function scriptureNode(reference: string): ArticleNode | undefined {
  const [firstId, lastId] = reference.split('-');
  const first = wordIdToOccurrence(firstId);
  if (!first) return undefined;
  if (lastId === undefined) return { kind: 'scripture', first };
  const last = wordIdToOccurrence(lastId);
  if (!last) return undefined;
  const isSameVerse =
    last.book === first.book && last.chapter === first.chapter && last.verse === first.verse;
  return isSameVerse ? { kind: 'scripture', first } : { kind: 'scripture', first, last };
}

type OpenElement = { tag: string; attributes: Map<string, string>; children: ArticleNode[] };

/** Adds nodes to a list, joining text that follows text into one node */
function appendNodes(children: ArticleNode[], nodes: ArticleNode[]): void {
  nodes.forEach((node) => {
    const previous = children.at(-1);
    if (node.kind === 'text' && previous?.kind === 'text') previous.text += node.text;
    else children.push(node);
  });
}

function textOf(nodes: ArticleNode[]): string {
  return nodes
    .map((node) => {
      if (node.kind === 'text') return node.text;
      if (node.kind === 'style' || node.kind === 'articleLink' || node.kind === 'language')
        return textOf(node.children);
      return '';
    })
    .join('');
}

/** Turns a closed element into the nodes it stands for */
function closeElement({ tag, attributes, children }: OpenElement): ArticleNode[] {
  if (STYLES.has(tag)) {
    // Narrowed by the set check above
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    return [{ kind: 'style', style: tag as ArticleStyle, children }];
  }
  if (tag === 's') {
    // One reference, a range, or several separated by spaces
    const references = textOf(children).trim().split(/\s+/);
    return references.flatMap((reference, index): ArticleNode[] => {
      const node = scriptureNode(reference) ?? { kind: 'text', text: reference };
      return index === 0 ? [node] : [{ kind: 'text', text: '; ' }, node];
    });
  }
  if (tag === 'heb' || tag === 'grk')
    return [{ kind: 'language', language: tag === 'heb' ? 'hbo' : 'grc', children }];
  if (tag === 'l') {
    const [handbook, articleKey] = (attributes.get('target') ?? '').split(':');
    return handbook && articleKey
      ? [{ kind: 'articleLink', handbook, articleKey, children }]
      : children;
  }
  return children;
}

/**
 * Reads a paragraph of a Handbook article, in the Encyclopedia package's markup (`<i>`, `<b>`,
 * `<u>`, `<sup>`, `<a>`, `<s>`, `<l target="…">` and `<img id="…"/>`), or a Textual note's text
 * (`<heb>`, `<grk>`, and `<b>`, `<i>` in the guide), as nodes to display. An unknown element shows
 * its content; a tag left open is closed at the end, and a stray closing tag is ignored, so no text
 * is ever lost.
 *
 * @param paragraph - One string of a section's `paragraphs`
 * @returns The paragraph's nodes in reading order
 */
export function parseArticleMarkup(paragraph: string): ArticleNode[] {
  const root: OpenElement = { tag: '', attributes: new Map(), children: [] };
  const stack: OpenElement[] = [root];
  const current = () => stack[stack.length - 1];
  const addText = (text: string) => {
    if (text) appendNodes(current().children, [{ kind: 'text', text: decodeEntities(text) }]);
  };

  let textStart = 0;
  Array.from(paragraph.matchAll(TAG_REGEX)).forEach((match) => {
    addText(paragraph.slice(textStart, match.index));
    textStart = match.index + match[0].length;
    const [, closing, tag, attributeText, selfClosing] = match;
    const attributes = new Map(
      Array.from(attributeText.matchAll(ATTRIBUTE_REGEX), ([, name, value]) => [
        name,
        decodeEntities(value),
      ]),
    );
    if (tag === 'img') {
      const imageId = attributes.get('id');
      if (imageId) current().children.push({ kind: 'image', imageId });
      return;
    }
    if (closing) {
      const index = stack.findLastIndex((element) => element.tag === tag);
      if (index <= 0) return;
      while (stack.length > index) {
        const element = stack.pop();
        if (element) appendNodes(current().children, closeElement(element));
      }
      return;
    }
    if (selfClosing) return;
    stack.push({ tag, attributes, children: [] });
  });
  addText(paragraph.slice(textStart));
  while (stack.length > 1) {
    const element = stack.pop();
    if (element) appendNodes(current().children, closeElement(element));
  }
  return root.children;
}

/**
 * The verses of a Handbook's word list, in its order, without repeats; word ids that name no verse
 * are left out
 */
export function wordIdsToOccurrences(wordIds: string[]): LibraryOccurrence[] {
  const seen = new Set<string>();
  return wordIds.flatMap((wordId) => {
    const occurrence = wordIdToOccurrence(wordId);
    if (!occurrence) return [];
    const key = `${occurrence.book} ${occurrence.chapter}:${occurrence.verse}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [occurrence];
  });
}
