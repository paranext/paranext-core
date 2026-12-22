import { useEffect, useRef, useState } from 'react';
import { compareProjectShortNames, DblResourceData, ResourceType } from 'platform-bible-utils';
import { MultiSelectComboBoxEntry } from '@/components/advanced/multi-select-combo-box.component';

/**
 * Whether a resource belongs to the section of the catalogue currently on display. An undefined
 * `resourceType` means "no type filter", so everything matches, as does an empty array — that is
 * what a multi-select with nothing chosen hands over.
 *
 * Shared by the resource rows and the language filter so the two can never disagree about which
 * resources are in play — a language offered by the filter always has rows behind it.
 */
export function matchesResourceType(
  resource: DblResourceData,
  resourceType?: ResourceType | ResourceType[],
): boolean {
  if (!resourceType) return true;
  if (!Array.isArray(resourceType)) return resource.type === resourceType;
  return resourceType.length === 0 || resourceType.includes(resource.type);
}

/**
 * Orders the picker's rows and the array {@link buildLanguageFilterOptions} returns. The rendered
 * language filter does not follow it: `MultiSelectComboBox` re-sorts its options itself when
 * `sortSelected` is set.
 */
const resourceTextCollator = new Intl.Collator();

/**
 * Orders resources for the picker: by language, then short name, then full name — Paratext 9's
 * default Install Resources order. Language-first is a deliberate exception to sorting lists by
 * short name; see `adr-project-name-short-name-first`.
 *
 * Compared locale-aware rather than ordinally as in Paratext 9, so a language starting with an
 * accented letter sorts beside its base letter instead of after "Z". Short names go through
 * {@link compareProjectShortNames}, like every other project list.
 *
 * @param a A resource to compare.
 * @param b The resource to compare it with.
 * @returns Negative, zero or positive, as `Array.prototype.sort` expects.
 */
export function compareResourcesForPicker(a: DblResourceData, b: DblResourceData): number {
  return (
    resourceTextCollator.compare(a.bestLanguageName, b.bestLanguageName) ||
    compareProjectShortNames(a.displayName, b.displayName) ||
    resourceTextCollator.compare(a.fullName, b.fullName)
  );
}

/**
 * Builds the language filter's options from the resources currently in play.
 *
 * Languages are returned alphabetically, never in catalogue order — a DBL catalogue arrives in an
 * arbitrary order that has nothing to do with what the user is likely to want. Languages that
 * already have an installed resource are `starred`, which `MultiSelectComboBox` promotes to the top
 * of the list when its `sortSelected` prop is set. Each entry carries its resource count as
 * `secondaryLabel`.
 *
 * Pass the same list the rows are drawn from — already narrowed with {@link matchesResourceType} on
 * a surface that scopes by type. Every language offered here has a resource behind it in whatever
 * it is given, so "selecting a language can never produce an empty result list" is a guarantee the
 * caller earns by deriving its rows and its options from one list, not one this function can make
 * on its own.
 *
 * Note that a consumer passing `sortSelected` re-sorts these entries itself, so the rendered order
 * is that component's (starred first, then selected, then alphabetical) rather than the plain
 * alphabetical order returned here.
 *
 * @param resources The resources in play — the same list the rows are drawn from.
 * @returns Alphabetically ordered entries, ready for `MultiSelectComboBox`.
 */
export function buildLanguageFilterOptions(
  resources: DblResourceData[],
): MultiSelectComboBoxEntry[] {
  const countByLanguage = new Map<string, number>();
  const installedLanguages = new Set<string>();

  resources.forEach((resource) => {
    const language = resource.bestLanguageName;
    countByLanguage.set(language, (countByLanguage.get(language) ?? 0) + 1);
    if (resource.installed) installedLanguages.add(language);
  });

  return Array.from(countByLanguage.entries())
    .sort(([a], [b]) => resourceTextCollator.compare(a, b))
    .map(([language, count]) => ({
      label: language,
      value: language,
      starred: installedLanguages.has(language),
      secondaryLabel: count.toString(),
    }));
}

/**
 * Splits a filter selection into the values its options currently offer and the ones they do not.
 *
 * A resource list's filter options narrow with the rest of the view — the type filter, a reloaded
 * catalogue — so a selection can name a value that is not on offer right now. Hand the filter only
 * `offered`: filtering rows on a held value would empty the list, and `Filter` labels a badge by
 * looking its value up in the options, so a held value would render as an X with no label.
 *
 * Held values are hidden, not discarded. Write a change back as `[...held, ...next]` so choosing a
 * visible value does not drop them, and they apply again once the options offer them. This is what
 * keeps a transient change of scope from destroying a saved selection; see
 * `adr-shared-list-scope-predicate`.
 *
 * @param selected The full selection, as saved.
 * @param entries The filter's current options.
 * @returns `offered` — the selected values `entries` contains, in selection order; `held` — the
 *   rest.
 */
export function partitionFilterSelection(
  selected: string[],
  entries: MultiSelectComboBoxEntry[],
): { offered: string[]; held: string[] } {
  const offeredValues = new Set(entries.map((entry) => entry.value));
  const offered: string[] = [];
  const held: string[] = [];
  selected.forEach((value) => (offeredValues.has(value) ? offered : held).push(value));
  return { offered, held };
}

/**
 * Tracks how many items from a large list should be visible, expanding the count as the user
 * scrolls a sentinel element into view.
 *
 * Attach `sentinelRef` to a `<div>` placed **inside a scrollable container**, directly after the
 * last rendered item. Each time the sentinel enters the viewport, the next page is appended.
 *
 * The visible count resets to the first page only when `resetKey` changes, not when `items` does. A
 * pick that moves one row to another section, or a catalog refresh, hands over a new array without
 * the user asking to start over, and resetting then would throw away the pages they scrolled to.
 *
 * @param items The full array to paginate.
 * @param resetKey Changes whenever the user changes what the list shows, such as a search or
 *   filter.
 * @param pageSize Number of items to show per page (default 50).
 * @returns `visibleItems` — the current slice; `sentinelRef` — attach to the scroll sentinel;
 *   `hasMore` — whether more items remain to load.
 */
export function useProgressiveList<T>(items: T[], resetKey: string, pageSize = 50) {
  const [visibleCount, setVisibleCount] = useState(pageSize);
  // Need to bed initialized as `null` to be compatible for Divider `ref` property
  // eslint-disable-next-line no-null/no-null
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [resetKey, pageSize]);

  useEffect(() => {
    if (visibleCount >= items.length) return;
    const el = sentinelRef.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisibleCount((c) => Math.min(c + pageSize, items.length));
      },
      { threshold: 0 },
    );
    // The current element (`el`) is always set in production (React commits refs before effects),
    // but may be null in renderHook tests where no real DOM is mounted.
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [visibleCount, items.length, pageSize]);

  return {
    visibleItems: items.slice(0, visibleCount),
    sentinelRef,
    hasMore: visibleCount < items.length,
  };
}

/**
 * Puts opening focus where a `ResourcePickerDialog` host wants it, from the host's
 * `DialogContent`'s `onOpenAutoFocus`.
 *
 * A dialog focuses its first tabbable element on open, which for an embedded picker is whatever the
 * host renders first — typically a close button, so a keyboard user starts on "leave" rather than
 * on the search they came to do. Ordering the JSX is not enough on its own: the picker disables its
 * search box whenever there is nothing to filter, and focus then falls through to Retry or to the
 * close button anyway.
 *
 * This lives beside the picker rather than at each host because the disabled condition is the
 * picker's own state. A host that re-derived it would go stale the moment that condition changed.
 * The picker re-claims focus itself once the box becomes enabled, so a host that opens the picker
 * mid-fetch does not strand the user on the shell.
 *
 * @param event The `onOpenAutoFocus` event. Prevented whenever this function places focus itself.
 * @param searchInput The picker's search box, from the ref passed as `searchInputRef`.
 * @param content The host's own dialog content, used when there is nothing to type into. Escape and
 *   the screen-reader announcement both still work from there.
 */
export function focusResourcePickerOnOpen(
  event: Event,
  searchInput: HTMLInputElement | null | undefined,
  content: HTMLElement | null | undefined,
) {
  if (searchInput && !searchInput.disabled) {
    event.preventDefault();
    searchInput.focus();
    return;
  }
  if (content) {
    event.preventDefault();
    content.focus();
  }
}
