import type {
  LibraryDomain,
  LibraryDomainKey,
  LibraryDomainKind,
  LibraryMeaning,
} from 'platform-lexical-tools';

/**
 * Domains are coloured by kind wherever they are shown, so lexical and contextual can be told
 * apart. The colours, with their dark-theme shades, are set in `dictionary.web-view.scss`.
 */
export const DOMAIN_KIND_CLASSES: { [kind in LibraryDomainKind]: string } = {
  lexical: 'tw:text-(--library-domain-lexical)',
  contextual: 'tw:text-(--library-domain-contextual)',
};

/** The outline of a meaning in the domain the user came from, in its kind's colour */
export const DOMAIN_KIND_BORDER_CLASSES: { [kind in LibraryDomainKind]: string } = {
  lexical: 'tw:border-(--library-domain-lexical-border)',
  contextual: 'tw:border-(--library-domain-contextual-border)',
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

/**
 * Whether a meaning carries a domain itself, as the domain's list of meanings finds it: a lexical
 * meaning in a lexical domain or one below it, a lexical meaning with the contextual domain as a
 * core domain, or a contextual meaning with the contextual domain. A contextual domain is matched
 * by its code, or by its label without the ellipses at its edges.
 */
export function isMeaningInDomain(meaning: LibraryMeaning, domain: LibraryDomainKey): boolean {
  if (domain.kind === 'lexical')
    return (
      meaning.kind === 'LEX' &&
      domain.code !== '' &&
      meaning.domains.some(({ code }) => code.startsWith(domain.code))
    );
  const label = toContextualDomainLabel(domain.label);
  const matches = (candidate: LibraryDomain) =>
    (domain.code !== '' && candidate.code === domain.code) ||
    toContextualDomainLabel(candidate.label) === label;
  return (meaning.kind === 'LEX' ? meaning.coreDomains : meaning.domains).some(matches);
}
