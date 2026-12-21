import {
  formatReplacementString,
  LanguageStrings,
  LocalizeKey,
  resolveLocalizedString,
} from 'platform-bible-utils';
import { DICTIONARY_TITLE_KEY } from './dictionary.utils';

/** The Library's own strings, without the `%platformLexicalTools_library_…%` wrapping */
const LIBRARY_STRING_NAMES = [
  'tab_dictionary',
  'tab_encyclopedia',
  'tab_images',
  'tab_maps',
  'tab_textualNotes',
  'tab_videos',
  'tab_articles',
  'tab_notYetAvailable',
  'back',
  'forward',
  'thisVerse',
  'allEntries',
  'lexicon_SDBH',
  'lexicon_SDBG',
  'filterPlaceholder',
  'listRange',
  'previousPage',
  'nextPage',
  'noEntriesInVerse',
  'noSeparateEntry',
  'noMatchingEntries',
  'noPackage',
  'loadError',
  'occurrences',
  'showAllContextualMeanings',
  'showContextualMeaningsInVerse',
  'usedHere',
  'inDomain',
  'kind_CON',
  'kind_VAL',
  'kind_COL',
  'synonyms',
  'antonyms',
  'collocations',
  'valency',
  'forms',
  'relatedLemmas',
  'relatedNames',
  'showLemmas',
  'hideLemmas',
  'notes',
  'inEnglish',
  'showMore',
  'domains',
  'lexicalDomains',
  'contextualDomains',
  'domainKind_lexical',
  'domainKind_contextual',
  'domainLinkTooltip',
  'filterDomainsPlaceholder',
  'domainMeaningCount',
  'noMatchingDomains',
  'showSubdomains',
  'hideSubdomains',
  'clearDomainFilter',
  'occurrences_one',
  'showAllContextualMeanings_one',
  'domainMeaningCount_one',
  'encyclopedia_passage',
  'encyclopedia_contents',
  'encyclopedia_thisWord',
  'encyclopedia_thisVerse',
  'encyclopedia_thisChapter',
  'encyclopedia_thisBook',
  'encyclopedia_showAll',
  'encyclopedia_nothingLinked',
  'encyclopedia_noPackage',
  'encyclopedia_showTopics',
  'encyclopedia_hideTopics',
  'encyclopedia_topics',
  'encyclopedia_details',
  'encyclopedia_pickArticle',
  'encyclopedia_articleNotFound',
  'encyclopedia_imageUnavailable',
  'images_noPackage',
  'images_nothingLinked',
  'maps_nothingLinked',
  'images_pickImage',
  'images_imageNotFound',
  'images_subject',
  'images_keywords',
  'images_references',
  'textualNotes_noPackage',
  'textualNotes_nothingLinked',
  'textualNotes_oldTestamentOnly',
  'textualNotes_pickNote',
  'textualNotes_noteNotFound',
  'textualNotes_rating',
  'textualNotes_factors',
  'textualNotes_remark',
  'textualNotes_suggestion',
  'textualNotes_aboutRatings',
  'textualNotes_aboutFactors',
  'textualNotes_attribution',
] as const;

export type LibraryStringName = (typeof LIBRARY_STRING_NAMES)[number];

function toKey(name: LibraryStringName): LocalizeKey {
  return `%platformLexicalTools_library_${name}%`;
}

export const SDBH_COPYRIGHT_KEY: LocalizeKey = '%platformLexicalTools_dictionary_sdbhCopyright%';
export const SDBG_COPYRIGHT_KEY: LocalizeKey = '%platformLexicalTools_dictionary_sdbgCopyright%';

export const LIBRARY_LOCALIZED_STRING_KEYS: LocalizeKey[] = [
  DICTIONARY_TITLE_KEY,
  SDBH_COPYRIGHT_KEY,
  SDBG_COPYRIGHT_KEY,
  ...LIBRARY_STRING_NAMES.map(toKey),
];

/**
 * Looks up one of the Library's strings and fills in its `{placeholders}`.
 *
 * @param localizedStrings - Strings resolved for {@link LIBRARY_LOCALIZED_STRING_KEYS}
 * @param name - Which string
 * @param replacements - Values for the string's placeholders
 * @returns The localized text, or its key until the strings have loaded
 */
export function libraryString(
  localizedStrings: LanguageStrings,
  name: LibraryStringName,
  replacements?: { [placeholder: string]: string | number },
): string {
  const key = toKey(name);
  // While the strings load there is nothing better to show than the key, as every web view does
  const text = resolveLocalizedString(localizedStrings[key], key);
  if (!replacements) return text;
  return formatReplacementString(
    text,
    Object.fromEntries(Object.entries(replacements).map(([k, v]) => [k, String(v)])),
  );
}

/** The Library's counts, each with a `_one` form for a count of one */
type LibraryCountName = 'occurrences' | 'showAllContextualMeanings' | 'domainMeaningCount';

/**
 * Looks up one of the Library's counts ("{count} occurrences") and fills in the count, in the
 * singular ("1 occurrence") for a count of one.
 *
 * @param localizedStrings - Strings resolved for {@link LIBRARY_LOCALIZED_STRING_KEYS}
 * @param name - Which count
 * @param count - The number to show
 * @returns The localized text, or its key until the strings have loaded
 */
export function libraryCountString(
  localizedStrings: LanguageStrings,
  name: LibraryCountName,
  count: number,
): string {
  return libraryString(localizedStrings, count === 1 ? `${name}_one` : name, { count });
}
