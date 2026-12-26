import type { LibraryDomainKey, LibraryMeaning } from 'platform-lexical-tools';
import { describe, expect, it } from 'vitest';
import { isMeaningInDomain } from './domain-label.utils';

function meaning(extra: Partial<LibraryMeaning>): LibraryMeaning {
  return {
    id: '000001001001000',
    kind: 'LEX',
    indent: 0,
    glosses: [],
    forms: [],
    valency: [],
    collocations: [],
    synonyms: [],
    antonyms: [],
    domains: [],
    coreDomains: [],
    occurrenceCount: 0,
    occurrences: [],
    isFallback: false,
    contextualMeanings: [],
    ...extra,
  };
}

const lexical = (code: string): LibraryDomainKey => ({
  lexicon: 'SDBH',
  kind: 'lexical',
  code,
  label: code,
});
const contextual = (code: string, label: string): LibraryDomainKey => ({
  lexicon: 'SDBH',
  kind: 'contextual',
  code,
  label,
});

describe('isMeaningInDomain', () => {
  const family = meaning({ domains: [{ code: '002001', label: 'Family' }] });

  it('finds a lexical meaning in its lexical domain and in the domains above it', () => {
    expect(isMeaningInDomain(family, lexical('002001'))).toBe(true);
    expect(isMeaningInDomain(family, lexical('002'))).toBe(true);
    expect(isMeaningInDomain(family, lexical('002002'))).toBe(false);
    expect(isMeaningInDomain(family, lexical('002001001'))).toBe(false);
  });

  it('never finds a meaning in context in a lexical domain', () => {
    const con = meaning({ kind: 'CON', domains: [{ code: '002001', label: 'Family' }] });
    expect(isMeaningInDomain(con, lexical('002001'))).toBe(false);
  });

  it("matches a contextual domain against a lexical meaning's core domains only", () => {
    const kinship = meaning({
      domains: [{ code: '097', label: 'Kinship' }],
      coreDomains: [{ code: '084', label: 'Human' }],
    });
    expect(isMeaningInDomain(kinship, contextual('084', 'Human'))).toBe(true);
    expect(isMeaningInDomain(kinship, contextual('097', 'Kinship'))).toBe(false);
  });

  it("matches a contextual domain against a meaning in context's domains, by code or by label", () => {
    const con = meaning({
      kind: 'CON',
      domains: [
        { code: '084', label: 'Human' },
        { code: '', label: 'Animal …' },
      ],
    });
    expect(isMeaningInDomain(con, contextual('084', 'Someone else'))).toBe(true);
    expect(isMeaningInDomain(con, contextual('', 'Animal'))).toBe(true);
    expect(isMeaningInDomain(con, contextual('', '… Animal'))).toBe(true);
    expect(isMeaningInDomain(con, contextual('', 'Divine'))).toBe(false);
    // An empty code matches only by label
    expect(
      isMeaningInDomain(
        meaning({ kind: 'CON', domains: [{ code: '', label: 'X' }] }),
        contextual('', 'Y'),
      ),
    ).toBe(false);
  });
});
