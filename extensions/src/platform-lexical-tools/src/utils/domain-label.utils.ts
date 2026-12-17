import type { LibraryDomainKind } from 'platform-lexical-tools';

/** Domains are coloured by kind wherever they are shown, so lexical and contextual can be told apart */
export const DOMAIN_KIND_CLASSES: { [kind in LibraryDomainKind]: string } = {
  lexical: 'tw:text-green-700 tw:dark:text-green-400',
  contextual: 'tw:text-purple-700 tw:dark:text-purple-400',
};

/** The characters an uncoded contextual domain's label may begin or end with: spaces and `…` */
export const CONTEXTUAL_DOMAIN_LABEL_EDGE = ' …';

const EDGE_PATTERN = /^[ …]+|[ …]+$/g;

/**
 * The label a contextual domain without a code is listed and found by. SDBH writes such a domain
 * with an ellipsis before or after it to show where the word stands in a relation ("Animal …", "…
 * Human"); the domain is the same either way, so the ellipses at its edges are ignored. An ellipsis
 * between two domains ("Divine … Human") names a domain of its own and is kept.
 *
 * Matches SQLite's `trim(label, CONTEXTUAL_DOMAIN_LABEL_EDGE)`, which the Dictionary package
 * queries use.
 */
export function toContextualDomainLabel(label: string): string {
  return label.replace(EDGE_PATTERN, '');
}
