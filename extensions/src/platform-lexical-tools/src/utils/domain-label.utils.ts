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
