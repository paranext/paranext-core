import { Fragment, useMemo } from 'react';
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import type {
  LibraryDomainKey,
  LibraryDomainMeaning,
  LibraryDomainMeanings,
  LibraryDomainSummary,
  LibraryEntryKey,
  LibraryLexicon,
} from 'platform-lexical-tools';
import { Button, SearchBar, Skeleton, ToggleGroup, ToggleGroupItem } from 'platform-bible-react';
import { LanguageStrings } from 'platform-bible-utils';
import { libraryCountString, libraryString, LibraryStringName } from '../../utils/library-ui.utils';
import { DOMAIN_KIND_CLASSES } from '../../utils/domain-label.utils';

/** How far each level of a nested lexical domain is indented, in rem */
const INDENT_PER_DEPTH = 1;

/** A label without accents, in lower case, so a filter matches however it is typed */
function toFilterKey(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function isLibraryLexicon(value: string): value is LibraryLexicon {
  return value === 'SDBH' || value === 'SDBG';
}

/** Identifies a domain within its lexicon; a contextual domain without a code by its label */
export function domainId({ kind, code, label }: LibraryDomainKey): string {
  return code === '' ? `${kind}::${label}` : `${kind}:${code}`;
}

/** Which parts of a lexicon's domain list are open, kept while the user looks into a domain */
export type LibraryDomainListOpenState = {
  /** Ids of the lexical domains whose subdomains are shown */
  lexicalDomainIds: string[];
  isLexicalSectionOpen: boolean;
  isContextualSectionOpen: boolean;
};

export const INITIAL_DOMAIN_LIST_OPEN_STATE: LibraryDomainListOpenState = {
  lexicalDomainIds: [],
  isLexicalSectionOpen: true,
  isContextualSectionOpen: true,
};

/** A lexical domain in the tree, with the ids of the domains above it */
type TreeDomain = { domain: LibraryDomainSummary; ancestorIds: string[]; hasChildren: boolean };

/**
 * Places each lexical domain under the nearest domain before it whose code starts its own. The
 * domains come in code order, so a domain's ancestors are always listed before it.
 */
function toTree(domains: LibraryDomainSummary[]): TreeDomain[] {
  const tree: TreeDomain[] = [];
  const stack: TreeDomain[] = [];
  domains.forEach((domain) => {
    while (stack.length > 0 && !domain.code.startsWith(stack[stack.length - 1].domain.code))
      stack.pop();
    const parent = stack.at(-1);
    if (parent) parent.hasChildren = true;
    const node: TreeDomain = {
      domain,
      ancestorIds: parent ? [...parent.ancestorIds, domainId(parent.domain)] : [],
      hasChildren: false,
    };
    tree.push(node);
    stack.push(node);
  });
  return tree;
}

export type LibraryDomainListProps = {
  localizedStrings: LanguageStrings;
  lexicon: LibraryLexicon;
  filter: string;
  /** The lexicon's domains; `undefined` while they load */
  domains: LibraryDomainSummary[] | undefined;
  onChangeLexicon: (lexicon: LibraryLexicon) => void;
  onChangeFilter: (filter: string) => void;
  onSelectDomain: (domain: LibraryDomainKey) => void;
  openState: LibraryDomainListOpenState;
  onChangeOpenState: (openState: LibraryDomainListOpenState) => void;
};

/**
 * Every domain of a lexicon, with how many lexical meanings each holds: the lexical domains as a
 * tree whose levels open one at a time, then the contextual domains. Each section folds away. The
 * filter matches part of a domain's name and lists the matches flat.
 */
export function LibraryDomainList({
  localizedStrings,
  lexicon,
  filter,
  domains,
  onChangeLexicon,
  onChangeFilter,
  onSelectDomain,
  openState,
  onChangeOpenState,
}: LibraryDomainListProps) {
  const text = (
    name: LibraryStringName,
    replacements?: { [placeholder: string]: string | number },
  ) => libraryString(localizedStrings, name, replacements);
  const isFiltering = filter.trim() !== '';

  const shown = useMemo(() => {
    const key = toFilterKey(filter.trim());
    const matching = (domains ?? []).filter(
      (domain) => !key || toFilterKey(domain.label).includes(key),
    );
    return {
      lexical: toTree(matching.filter((domain) => domain.kind === 'lexical')),
      contextual: matching
        .filter((domain) => domain.kind === 'contextual')
        .map((domain): TreeDomain => ({ domain, ancestorIds: [], hasChildren: false })),
    };
  }, [domains, filter]);

  const openIds = useMemo(() => new Set(openState.lexicalDomainIds), [openState.lexicalDomainIds]);

  const toggleDomain = (id: string) =>
    onChangeOpenState({
      ...openState,
      lexicalDomainIds: openIds.has(id)
        ? openState.lexicalDomainIds.filter((openId) => openId !== id)
        : [...openState.lexicalDomainIds, id],
    });

  const renderDomain = ({ domain, hasChildren }: TreeDomain) => {
    const id = domainId(domain);
    const isOpen = openIds.has(id);
    // Filtered, the levels between are missing, so the matches are listed flat
    const depth = isFiltering ? 0 : domain.depth;
    return (
      <li
        key={id}
        className="tw:flex tw:items-center"
        style={{ paddingInlineStart: `${depth * INDENT_PER_DEPTH}rem` }}
      >
        {!isFiltering && hasChildren ? (
          <Button
            variant="ghost"
            size="icon"
            className="tw:size-6 tw:shrink-0"
            aria-expanded={isOpen}
            aria-label={text(isOpen ? 'hideSubdomains' : 'showSubdomains', {
              domain: domain.label,
            })}
            onClick={() => toggleDomain(id)}
          >
            {isOpen ? <ChevronDown /> : <ChevronRight className="tw:rtl:rotate-180" />}
          </Button>
        ) : (
          !isFiltering && <span className="tw:size-6 tw:shrink-0" aria-hidden />
        )}
        <Button
          variant="ghost"
          className="tw:h-auto tw:min-w-0 tw:flex-1 tw:justify-between tw:gap-3 tw:px-2 tw:py-1 tw:text-start tw:font-normal"
          onClick={() => onSelectDomain(domain)}
        >
          <span className={`tw:truncate ${DOMAIN_KIND_CLASSES[domain.kind]}`}>{domain.label}</span>
          <span className="tw:shrink-0 tw:text-xs tw:text-muted-foreground">
            {domain.meaningCount}
          </span>
        </Button>
      </li>
    );
  };

  const renderSection = (
    heading: LibraryStringName,
    sectionDomains: TreeDomain[],
    isOpen: boolean,
    onToggle: () => void,
  ) => {
    const visible = isFiltering
      ? sectionDomains
      : sectionDomains.filter(({ ancestorIds }) => ancestorIds.every((id) => openIds.has(id)));
    return (
      sectionDomains.length > 0 && (
        <section>
          <h3>
            <button
              type="button"
              className="tw:flex tw:w-full tw:cursor-pointer tw:items-center tw:gap-1 tw:px-3 tw:pt-2 tw:text-xs tw:font-semibold tw:uppercase tw:text-muted-foreground"
              aria-expanded={isOpen}
              onClick={onToggle}
            >
              {isOpen ? (
                <ChevronDown className="tw:size-3.5" />
              ) : (
                <ChevronRight className="tw:size-3.5 tw:rtl:rotate-180" />
              )}
              {text(heading)}
            </button>
          </h3>
          {isOpen && <ul className="tw:flex tw:flex-col tw:px-1">{visible.map(renderDomain)}</ul>}
        </section>
      )
    );
  };

  return (
    <div className="tw:flex tw:flex-col tw:gap-1 tw:pb-2">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:px-3 tw:pt-2">
        <ToggleGroup
          type="single"
          size="sm"
          value={lexicon}
          onValueChange={(value) => {
            if (isLibraryLexicon(value)) onChangeLexicon(value);
          }}
        >
          <ToggleGroupItem value="SDBH">{text('lexicon_SDBH')}</ToggleGroupItem>
          <ToggleGroupItem value="SDBG">{text('lexicon_SDBG')}</ToggleGroupItem>
        </ToggleGroup>
        <SearchBar
          value={filter}
          onSearch={onChangeFilter}
          placeholder={text('filterDomainsPlaceholder')}
          className="tw:min-w-40 tw:flex-1"
        />
      </div>
      {!domains && <Skeleton className="tw:mx-3 tw:h-24" />}
      {domains && shown.lexical.length === 0 && shown.contextual.length === 0 && (
        <p className="tw:px-3 tw:text-muted-foreground">{text('noMatchingDomains')}</p>
      )}
      {renderSection('lexicalDomains', shown.lexical, openState.isLexicalSectionOpen, () =>
        onChangeOpenState({ ...openState, isLexicalSectionOpen: !openState.isLexicalSectionOpen }),
      )}
      {renderSection('contextualDomains', shown.contextual, openState.isContextualSectionOpen, () =>
        onChangeOpenState({
          ...openState,
          isContextualSectionOpen: !openState.isContextualSectionOpen,
        }),
      )}
    </div>
  );
}

/** Consecutive meanings of the same entry, shown together */
type EntryGroup = { key: LibraryEntryKey; lemma: string; meanings: LibraryDomainMeaning[] };

function groupByEntry(meanings: LibraryDomainMeaning[]): EntryGroup[] {
  const groups: EntryGroup[] = [];
  meanings.forEach((meaning) => {
    const group = groups.at(-1);
    if (group?.key.entryId === meaning.entryId) group.meanings.push(meaning);
    else
      groups.push({
        key: { lexicon: meaning.lexicon, entryId: meaning.entryId },
        lemma: meaning.lemma,
        meanings: [meaning],
      });
  });
  return groups;
}

/** A lexical meaning's label in a list: its letter, or for SDBG its Louw–Nida number */
function meaningLabel(meaning: LibraryDomainMeaning): string | undefined {
  if (meaning.letter) return `(${meaning.letter})`;
  return meaning.code;
}

export type LibraryDomainMeaningListProps = {
  localizedStrings: LanguageStrings;
  domain: LibraryDomainKey;
  /** The page of meanings; `undefined` while it loads */
  page: LibraryDomainMeanings | undefined;
  /** Index of the page's first meaning */
  start: number;
  pageSize: number;
  onSelectDomain: (domain: LibraryDomainKey) => void;
  onSelectEntry: (key: LibraryEntryKey) => void;
  onChangeStart: (start: number) => void;
  /** Lists all entries again, not only those in the domain */
  onClearDomain: () => void;
};

/**
 * The entries and lexical meanings in a domain, as a filter on the list of all entries. A lexical
 * domain shows the domains above it, each a link that widens the list to it.
 */
export function LibraryDomainMeaningList({
  localizedStrings,
  domain,
  page,
  start,
  pageSize,
  onSelectDomain,
  onSelectEntry,
  onChangeStart,
  onClearDomain,
}: LibraryDomainMeaningListProps) {
  const text = (
    name: LibraryStringName,
    replacements?: { [placeholder: string]: string | number },
  ) => libraryString(localizedStrings, name, replacements);
  const path = page?.path.length ? page.path : [domain];
  const total = page?.total ?? 0;
  const end = Math.min(start + pageSize, total);
  const language = domain.lexicon === 'SDBG' ? 'grc' : 'hbo';

  return (
    <div className="tw:flex tw:flex-col tw:gap-2 tw:pb-2">
      <div className="tw:mx-3 tw:rounded-md tw:border tw:px-3 tw:py-2">
        <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
          <span className="tw:text-xs tw:uppercase tw:text-muted-foreground">
            {text(domain.kind === 'lexical' ? 'domainKind_lexical' : 'domainKind_contextual')}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="tw:size-6"
            aria-label={text('clearDomainFilter', { domain: path.at(-1)?.label ?? domain.label })}
            title={text('clearDomainFilter', { domain: path.at(-1)?.label ?? domain.label })}
            onClick={onClearDomain}
          >
            <X className="tw:size-4" />
          </Button>
        </div>
        <nav className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-1 tw:text-lg">
          {path.map((step, index) => (
            <Fragment key={domainId(step)}>
              {index > 0 && (
                <span className="tw:text-muted-foreground" aria-hidden>
                  ›
                </span>
              )}
              {index < path.length - 1 ? (
                <button
                  type="button"
                  className={`tw:cursor-pointer tw:underline-offset-2 tw:hover:underline ${DOMAIN_KIND_CLASSES[step.kind]}`}
                  onClick={() => onSelectDomain(step)}
                >
                  {step.label}
                </button>
              ) : (
                <h2 className={`tw:font-semibold ${DOMAIN_KIND_CLASSES[step.kind]}`}>
                  {step.label}
                </h2>
              )}
            </Fragment>
          ))}
        </nav>
        {page && (
          <div className="tw:text-sm tw:text-muted-foreground">
            {libraryCountString(localizedStrings, 'domainMeaningCount', total)}
          </div>
        )}
      </div>
      {!page && <Skeleton className="tw:mx-3 tw:h-24" />}
      {page && (
        <ul className="tw:flex tw:flex-col">
          {groupByEntry(page.meanings).map((group) => (
            <li key={`${group.key.lexicon}:${group.key.entryId}`}>
              <Button
                variant="ghost"
                className="tw:h-auto tw:w-full tw:items-baseline tw:justify-start tw:gap-3 tw:px-3 tw:py-1.5 tw:text-start tw:font-normal"
                onClick={() => onSelectEntry(group.key)}
              >
                <span className="tw:shrink-0 tw:text-lg" dir="auto" lang={language}>
                  {group.lemma}
                </span>
                <span className="tw:flex tw:min-w-0 tw:flex-col tw:text-sm tw:text-muted-foreground">
                  {group.meanings.map((meaning) => (
                    <span key={meaning.lexicalMeaningId} className="tw:truncate">
                      {meaningLabel(meaning) && (
                        <span className="tw:me-1 tw:text-foreground">{meaningLabel(meaning)}</span>
                      )}
                      {meaning.glosses.join(', ')}
                    </span>
                  ))}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {page && total > pageSize && (
        <div className="tw:flex tw:items-center tw:justify-between tw:px-3 tw:text-sm">
          <Button
            variant="outline"
            size="sm"
            disabled={start === 0}
            onClick={() => onChangeStart(Math.max(0, start - pageSize))}
          >
            {text('previousPage')}
          </Button>
          <span className="tw:text-muted-foreground">
            {text('listRange', { start: start + 1, end, total })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={end >= total}
            onClick={() => onChangeStart(start + pageSize)}
          >
            {text('nextPage')}
          </Button>
        </div>
      )}
    </div>
  );
}
