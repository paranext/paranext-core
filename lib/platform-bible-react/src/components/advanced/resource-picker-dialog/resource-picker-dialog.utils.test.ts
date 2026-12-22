import { renderHook, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DblResourceData, ResourceType } from 'platform-bible-utils';
import {
  buildLanguageFilterOptions,
  compareResourcesForPicker,
  matchesResourceType,
  partitionFilterSelection,
  useProgressiveList,
} from './resource-picker-dialog.utils';
import {
  MANY_LANGUAGE_INSTALLED_LANGUAGES,
  MANY_LANGUAGE_NON_SCRIPTURE_LANGUAGES,
  MANY_LANGUAGE_RESOURCES,
} from './resource-picker-dialog.data';
import { getResourcePickerBodyState } from './resource-picker-dialog.component';

const SETTLED_WITH_ROWS = {
  isResourcesLoading: false,
  hasResourcesError: false,
  hasNoResults: false,
  canClearFiltersHelp: false,
  areDownloadsUnavailable: false,
};

describe('getResourcePickerBodyState', () => {
  it('shows the list when there is something to show', () => {
    expect(getResourcePickerBodyState(SETTLED_WITH_ROWS)).toBe('list');
  });

  it('shows the spinner while the catalog has not settled', () => {
    expect(getResourcePickerBodyState({ ...SETTLED_WITH_ROWS, isResourcesLoading: true })).toBe(
      'loading',
    );
  });

  // A fetch can fail partially — one source of several — and replacing a usable list with an error
  // card throws away resources the user can act on. The `notice` prop explains an incomplete list;
  // the error state is for having nothing to show at all.
  it('keeps the list when a fetch failed but something still loaded', () => {
    expect(getResourcePickerBodyState({ ...SETTLED_WITH_ROWS, hasResourcesError: true })).toBe(
      'list',
    );
  });

  // An empty list caused by a fetch that never arrived is not an answer about the catalog, so the
  // failure outranks the emptiness states the user cannot act on.
  it('reports the failure when nothing loaded and no filter is to blame', () => {
    expect(
      getResourcePickerBodyState({
        isResourcesLoading: false,
        hasResourcesError: true,
        hasNoResults: true,
        canClearFiltersHelp: false,
        areDownloadsUnavailable: true,
      }),
    ).toBe('error');
  });

  it('blames the user own clearable filters before reporting a fetch failure', () => {
    expect(
      getResourcePickerBodyState({
        isResourcesLoading: false,
        hasResourcesError: true,
        hasNoResults: true,
        canClearFiltersHelp: true,
        areDownloadsUnavailable: true,
      }),
    ).toBe('filteredEmpty');
  });

  it('blames clearable filters before anything the user cannot act on', () => {
    expect(
      getResourcePickerBodyState({
        ...SETTLED_WITH_ROWS,
        hasNoResults: true,
        canClearFiltersHelp: true,
        areDownloadsUnavailable: true,
      }),
    ).toBe('filteredEmpty');
  });

  it('explains an installation that cannot download once no filter is to blame', () => {
    expect(
      getResourcePickerBodyState({
        ...SETTLED_WITH_ROWS,
        hasNoResults: true,
        areDownloadsUnavailable: true,
      }),
    ).toBe('downloadsUnavailable');
  });

  it('falls back to the plain empty state for a genuinely empty catalog', () => {
    expect(getResourcePickerBodyState({ ...SETTLED_WITH_ROWS, hasNoResults: true })).toBe('empty');
  });
});

type IOCallback = (entries: Partial<IntersectionObserverEntry>[]) => void;
let ioCallback: IOCallback;
const mockObserve = vi.fn();
const mockDisconnect = vi.fn();

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    vi.fn((cb: IOCallback) => {
      ioCallback = cb;
      return { observe: mockObserve, disconnect: mockDisconnect };
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const makeItems = (count: number) => Array.from({ length: count }, (_, i) => i);

describe('useProgressiveList', () => {
  it('returns the first pageSize items initially and reports hasMore', () => {
    const items = makeItems(120);
    const { result } = renderHook(() => useProgressiveList(items, 'filters', 50));

    expect(result.current.visibleItems).toHaveLength(50);
    expect(result.current.visibleItems[0]).toBe(0);
    expect(result.current.visibleItems[49]).toBe(49);
    expect(result.current.hasMore).toBe(true);
  });

  it('appends the next page when the sentinel intersects', () => {
    const items = makeItems(120);
    const { result } = renderHook(() => useProgressiveList(items, 'filters', 50));

    act(() => {
      ioCallback([{ isIntersecting: true }]);
    });

    expect(result.current.visibleItems).toHaveLength(100);
    expect(result.current.hasMore).toBe(true);
  });

  it('resets to the first page when the reset key changes', () => {
    const { result, rerender } = renderHook(
      ({ items, resetKey }) => useProgressiveList(items, resetKey, 50),
      { initialProps: { items: makeItems(120), resetKey: 'filters-a' } },
    );

    act(() => {
      ioCallback([{ isIntersecting: true }]);
    });
    expect(result.current.visibleItems).toHaveLength(100);

    rerender({ items: makeItems(80), resetKey: 'filters-b' });

    expect(result.current.visibleItems).toHaveLength(50);
  });

  // A host that rebuilds the list on every render, or a catalog refresh, hands over a new array
  // without the user having changed anything; snapping back to the first page would lose their place.
  it('keeps the pages already shown when the items change but the reset key does not', () => {
    const { result, rerender } = renderHook(
      ({ items, resetKey }) => useProgressiveList(items, resetKey, 50),
      { initialProps: { items: makeItems(120), resetKey: 'filters-a' } },
    );

    act(() => {
      ioCallback([{ isIntersecting: true }]);
    });
    expect(result.current.visibleItems).toHaveLength(100);

    rerender({ items: makeItems(119), resetKey: 'filters-a' });

    expect(result.current.visibleItems).toHaveLength(100);
  });

  it('sets hasMore to false and caps visibleItems at items.length when list is small', () => {
    const items = makeItems(20);
    const { result } = renderHook(() => useProgressiveList(items, 'filters', 50));

    expect(result.current.visibleItems).toHaveLength(20);
    expect(result.current.hasMore).toBe(false);
  });

  it('does not advance the page when the sentinel fires with isIntersecting false', () => {
    const items = makeItems(120);
    const { result } = renderHook(() => useProgressiveList(items, 'filters', 50));

    act(() => {
      ioCallback([{ isIntersecting: false }]);
    });

    expect(result.current.visibleItems).toHaveLength(50);
  });
});

describe('matchesResourceType', () => {
  const scriptureResource: DblResourceData = {
    dblEntryUid: 'uid',
    displayName: 'RES',
    fullName: 'Resource',
    bestLanguageName: 'Swahili',
    type: 'ScriptureResource',
    size: 1000,
    installed: false,
    updateAvailable: false,
    projectId: 'prj',
  };

  it('matches everything when no type is requested', () => {
    expect(matchesResourceType(scriptureResource, undefined)).toBe(true);
  });

  it('matches a single requested type', () => {
    expect(matchesResourceType(scriptureResource, 'ScriptureResource')).toBe(true);
    expect(matchesResourceType(scriptureResource, 'XmlResource')).toBe(false);
  });

  it('matches any type in a requested list', () => {
    expect(matchesResourceType(scriptureResource, ['XmlResource', 'ScriptureResource'])).toBe(true);
    expect(matchesResourceType(scriptureResource, ['XmlResource', 'CommentaryResource'])).toBe(
      false,
    );
  });

  it('treats an empty list as no filter, which is what an untouched multi-select hands over', () => {
    expect(matchesResourceType(scriptureResource, [])).toBe(true);
  });
});

describe('buildLanguageFilterOptions', () => {
  // Both call sites scope their catalogue with `matchesResourceType` and build the options from the
  // result, which is what keeps the offered languages and the rendered rows in agreement.
  const scopedTo = (resources: DblResourceData[], type: ResourceType | ResourceType[]) =>
    resources.filter((r) => matchesResourceType(r, type));

  const resource = (
    overrides: Partial<DblResourceData> & Pick<DblResourceData, 'bestLanguageName'>,
  ): DblResourceData => ({
    dblEntryUid: `uid-${overrides.bestLanguageName}`,
    displayName: 'RES',
    fullName: 'Resource',
    type: 'ScriptureResource',
    size: 1000,
    installed: false,
    updateAvailable: false,
    projectId: 'prj',
    ...overrides,
  });

  it('returns one entry per distinct language, alphabetically', () => {
    const options = buildLanguageFilterOptions([
      resource({ bestLanguageName: 'Swahili' }),
      resource({ bestLanguageName: 'Amharic', dblEntryUid: '2' }),
      resource({ bestLanguageName: 'Swahili', dblEntryUid: '3' }),
      resource({ bestLanguageName: 'Nepali', dblEntryUid: '4' }),
    ]);

    expect(options.map((o) => o.label)).toEqual(['Amharic', 'Nepali', 'Swahili']);
    expect(options.every((o) => o.value === o.label)).toBe(true);
  });

  it('stars languages that have at least one installed resource', () => {
    const options = buildLanguageFilterOptions([
      resource({ bestLanguageName: 'Amharic', installed: true }),
      resource({ bestLanguageName: 'Nepali' }),
      // Swahili has an uninstalled resource first, then an installed one.
      resource({ bestLanguageName: 'Swahili', dblEntryUid: '3' }),
      resource({ bestLanguageName: 'Swahili', dblEntryUid: '4', installed: true }),
    ]);

    expect(options.find((o) => o.label === 'Amharic')?.starred).toBe(true);
    expect(options.find((o) => o.label === 'Swahili')?.starred).toBe(true);
    expect(options.find((o) => o.label === 'Nepali')?.starred).toBe(false);
  });

  it('reports the per-language resource count as the secondary label', () => {
    const options = buildLanguageFilterOptions([
      resource({ bestLanguageName: 'Swahili' }),
      resource({ bestLanguageName: 'Swahili', dblEntryUid: '2' }),
      resource({ bestLanguageName: 'Swahili', dblEntryUid: '3' }),
      resource({ bestLanguageName: 'Nepali' }),
    ]);

    expect(options.find((o) => o.label === 'Swahili')?.secondaryLabel).toBe('3');
    expect(options.find((o) => o.label === 'Nepali')?.secondaryLabel).toBe('1');
  });

  it('omits languages the scoped list has no resource for, so the filter cannot dead-end', () => {
    const resources = [
      resource({ bestLanguageName: 'Amharic', type: 'ScriptureResource' }),
      // Coptic exists in the catalogue, but only as a non-Scripture resource.
      resource({ bestLanguageName: 'Coptic', type: 'XmlResource' }),
    ];

    expect(
      buildLanguageFilterOptions(scopedTo(resources, 'ScriptureResource')).map((o) => o.label),
    ).toEqual(['Amharic']);
    // Without a type filter both languages are offered.
    expect(buildLanguageFilterOptions(resources).map((o) => o.label)).toEqual([
      'Amharic',
      'Coptic',
    ]);
  });

  it('counts only the resources in the scoped list', () => {
    const options = buildLanguageFilterOptions(
      scopedTo(
        [
          resource({ bestLanguageName: 'Swahili', type: 'ScriptureResource' }),
          resource({ bestLanguageName: 'Swahili', dblEntryUid: '2', type: 'XmlResource' }),
        ],
        'ScriptureResource',
      ),
    );

    expect(options.find((o) => o.label === 'Swahili')?.secondaryLabel).toBe('1');
  });

  it('offers only languages holding a resource of one of several scoped types', () => {
    const options = buildLanguageFilterOptions(
      scopedTo(
        [
          resource({ bestLanguageName: 'Amharic', type: 'ScriptureResource' }),
          resource({ bestLanguageName: 'Nepali', dblEntryUid: '2', type: 'CommentaryResource' }),
          resource({ bestLanguageName: 'Swahili', dblEntryUid: '3', type: 'XmlResource' }),
        ],
        ['ScriptureResource', 'CommentaryResource'],
      ),
    );

    expect(options.map((o) => o.label)).toEqual(['Amharic', 'Nepali']);
  });

  it('orders the real catalogue fixture alphabetically rather than in catalogue order', () => {
    const options = buildLanguageFilterOptions(MANY_LANGUAGE_RESOURCES);
    const labels = options.map((o) => o.label);

    // The fixture is emitted in a deliberately non-alphabetical order, so this fails if the
    // sort is dropped and deduplicated catalogue order leaks through.
    expect(labels).not.toEqual([
      ...new Set(MANY_LANGUAGE_RESOURCES.map((r) => r.bestLanguageName)),
    ]);
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
  });

  it('stars every installed language in the real catalogue fixture', () => {
    const starred = buildLanguageFilterOptions(MANY_LANGUAGE_RESOURCES)
      .filter((o) => o.starred)
      .map((o) => o.label);

    expect(starred).toEqual(
      [...MANY_LANGUAGE_INSTALLED_LANGUAGES].sort((a, b) => a.localeCompare(b)),
    );
  });

  it('drops the non-Scripture-only languages when scoped to Scripture resources', () => {
    const labels = buildLanguageFilterOptions(
      scopedTo(MANY_LANGUAGE_RESOURCES, 'ScriptureResource'),
    ).map((o) => o.label);

    MANY_LANGUAGE_NON_SCRIPTURE_LANGUAGES.forEach((language) => {
      expect(labels).not.toContain(language);
    });
  });

  it('offers exactly the languages that have a Scripture resource, in both directions', () => {
    const labels = buildLanguageFilterOptions(
      scopedTo(MANY_LANGUAGE_RESOURCES, 'ScriptureResource'),
    ).map((o) => o.label);
    const withScripture = new Set(
      MANY_LANGUAGE_RESOURCES.filter((r) => r.type === 'ScriptureResource').map(
        (r) => r.bestLanguageName,
      ),
    );

    // The one-directional assertion above passes even if the filter lets extra languages through.
    // Comparing both directions is what makes "no offered language can dead-end" checkable.
    expect([...labels].sort()).toEqual([...withScripture].sort());
  });
});

describe('partitionFilterSelection', () => {
  const entries = [
    { value: 'Amharic', label: 'Amharic' },
    { value: 'Nepali', label: 'Nepali' },
  ];

  it('splits a selection into the values the options offer and the ones they do not', () => {
    expect(partitionFilterSelection(['Coptic', 'Nepali', 'Syriac'], entries)).toEqual({
      offered: ['Nepali'],
      held: ['Coptic', 'Syriac'],
    });
  });

  it('holds nothing when every selected value is on offer', () => {
    expect(partitionFilterSelection(['Amharic'], entries)).toEqual({
      offered: ['Amharic'],
      held: [],
    });
  });

  it('holds the whole selection when nothing is on offer', () => {
    expect(partitionFilterSelection(['Coptic'], [])).toEqual({ offered: [], held: ['Coptic'] });
  });
});

describe('compareResourcesForPicker', () => {
  const resource = (
    bestLanguageName: string,
    displayName: string,
    fullName = 'Resource',
  ): DblResourceData => ({
    dblEntryUid: `uid-${bestLanguageName}-${displayName}-${fullName}`,
    displayName,
    fullName,
    bestLanguageName,
    type: 'ScriptureResource',
    size: 1000,
    installed: false,
    updateAvailable: false,
    projectId: 'prj',
  });

  const sortedShortNames = (resources: DblResourceData[]) =>
    [...resources].sort(compareResourcesForPicker).map((r) => r.displayName);

  it('orders by language first', () => {
    expect(sortedShortNames([resource('Spanish', 'AAA'), resource('English', 'ZZZ')])).toEqual([
      'ZZZ',
      'AAA',
    ]);
  });

  it('orders by short name within a language', () => {
    expect(sortedShortNames([resource('English', 'NIV'), resource('English', 'ESV')])).toEqual([
      'ESV',
      'NIV',
    ]);
  });

  it('orders by full name when language and short name tie', () => {
    const sorted = [
      resource('English', 'NIV', 'New International Version 2011'),
      resource('English', 'NIV', 'New International Version 1984'),
    ].sort(compareResourcesForPicker);
    expect(sorted.map((r) => r.fullName)).toEqual([
      'New International Version 1984',
      'New International Version 2011',
    ]);
  });

  // Short names compare as every other project list does (`compareProjectShortNames`), ignoring
  // case and accents, so only the full name can separate these.
  it('falls through to the full name for short names that differ only in case or accents', () => {
    const sorted = [
      resource('English', 'esv', 'Z Version'),
      resource('English', 'ESV', 'A Version'),
      resource('English', 'Ésv', 'M Version'),
    ].sort(compareResourcesForPicker);
    expect(sorted.map((r) => r.fullName)).toEqual(['A Version', 'M Version', 'Z Version']);
  });

  // A code-unit comparison puts every uppercase name before every lowercase one.
  it('does not group uppercase names before lowercase ones', () => {
    expect(sortedShortNames([resource('English', 'KJV'), resource('English', 'esv')])).toEqual([
      'esv',
      'KJV',
    ]);
  });

  // A code-unit comparison puts a language starting with an accented letter after "Z". Sorting
  // locale-aware keeps it beside its base letter, as the language filter lists it.
  it('sorts an accented language with its base letter', () => {
    expect(
      sortedShortNames([resource('French', 'F'), resource('Éwé', 'W'), resource('English', 'E')]),
    ).toEqual(['E', 'W', 'F']);
  });

  it('puts a resource with no language before named languages', () => {
    expect(sortedShortNames([resource('Afrikaans', 'AFR'), resource('', 'TNN')])).toEqual([
      'TNN',
      'AFR',
    ]);
  });

  it('treats resources with the same language, short name and full name as equal', () => {
    const original = resource('English', 'NIV');
    expect(compareResourcesForPicker(original, { ...original, dblEntryUid: 'other' })).toBe(0);
  });
});
