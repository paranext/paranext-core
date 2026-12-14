"use strict";
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const resizable = require("./resizable.cjs");
const jsxRuntime = require("react/jsx-runtime");
const platformBibleUtils = require("platform-bible-utils");
const lucideReact = require("lucide-react");
const React = require("react");
function matchesResourceType(resource, resourceType) {
  if (!resourceType) return true;
  if (!Array.isArray(resourceType)) return resource.type === resourceType;
  return resourceType.length === 0 || resourceType.includes(resource.type);
}
const resourceTextCollator = new Intl.Collator();
function compareResourcesForPicker(a, b) {
  return resourceTextCollator.compare(a.bestLanguageName, b.bestLanguageName) || platformBibleUtils.compareProjectShortNames(a.displayName, b.displayName) || resourceTextCollator.compare(a.fullName, b.fullName);
}
function buildLanguageFilterOptions(resources) {
  const countByLanguage = /* @__PURE__ */ new Map();
  const installedLanguages = /* @__PURE__ */ new Set();
  resources.forEach((resource) => {
    const language = resource.bestLanguageName;
    countByLanguage.set(language, (countByLanguage.get(language) ?? 0) + 1);
    if (resource.installed) installedLanguages.add(language);
  });
  return Array.from(countByLanguage.entries()).sort(([a], [b]) => resourceTextCollator.compare(a, b)).map(([language, count]) => ({
    label: language,
    value: language,
    starred: installedLanguages.has(language),
    secondaryLabel: count.toString()
  }));
}
function partitionFilterSelection(selected, entries) {
  const offeredValues = new Set(entries.map((entry) => entry.value));
  const offered = [];
  const held = [];
  selected.forEach((value) => (offeredValues.has(value) ? offered : held).push(value));
  return { offered, held };
}
function useProgressiveList(items, resetKey, pageSize = 50) {
  const [visibleCount, setVisibleCount] = React.useState(pageSize);
  const sentinelRef = React.useRef(null);
  React.useEffect(() => {
    setVisibleCount(pageSize);
  }, [resetKey, pageSize]);
  React.useEffect(() => {
    if (visibleCount >= items.length) return;
    const el = sentinelRef.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisibleCount((c) => Math.min(c + pageSize, items.length));
      },
      { threshold: 0 }
    );
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [visibleCount, items.length, pageSize]);
  return {
    visibleItems: items.slice(0, visibleCount),
    sentinelRef,
    hasMore: visibleCount < items.length
  };
}
function focusResourcePickerOnOpen(event, searchInput, content) {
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
const RESOURCE_PICKER_DIALOG_STRING_KEYS = Object.freeze([
  "%resourcePicker_title%",
  "%resourcePicker_description%",
  "%resourcePicker_description_withRemove%",
  "%resourcePicker_section_already_selected%",
  "%resourcePicker_section_team%",
  "%resourcePicker_section_team_caption%",
  "%resourcePicker_section_user%",
  "%resourcePicker_section_user_caption%",
  "%resourcePicker_teamLock%",
  "%resourcePicker_removeFromList%",
  "%resourcePicker_section_installed%",
  "%resourcePicker_section_available_to_download%",
  "%resourcePicker_no_results%",
  "%resourcePicker_search_placeholder%",
  "%resourcePicker_language_filter_any%",
  "%resourcePicker_language_filter_multipleSelected%",
  "%resourcePicker_language_filter_search_placeholder%",
  "%resourcePicker_language_filter_no_results%",
  "%resourcePicker_showing_count%",
  "%resourcePicker_load_error%",
  "%resourcePicker_retry%",
  "%resourcePicker_no_results_filtered%",
  "%resourcePicker_clear_filters%",
  "%resourcePicker_downloads_unavailable%"
]);
const localizeString$1 = (strings, key) => strings[key] ?? key;
function ResourceRowCells({ resource }) {
  return /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
    /* @__PURE__ */ jsxRuntime.jsx(resizable.TableCell, { className: "tw:max-w-0 tw:truncate tw:border-0 tw:py-1 tw:pe-2 tw:text-start tw:font-normal", children: /* @__PURE__ */ jsxRuntime.jsx("span", { title: resource.displayName, children: resource.displayName }) }),
    /* @__PURE__ */ jsxRuntime.jsx(resizable.TableCell, { className: "tw:max-w-0 tw:truncate tw:border-0 tw:py-1 tw:ps-2", children: /* @__PURE__ */ jsxRuntime.jsx("span", { title: resource.fullName, children: resource.fullName }) }),
    /* @__PURE__ */ jsxRuntime.jsx(resizable.TableCell, { className: "tw:max-w-0 tw:truncate tw:border-0 tw:py-1 tw:ps-4 tw:text-end tw:text-muted-foreground", children: /* @__PURE__ */ jsxRuntime.jsx("span", { title: resource.bestLanguageName, children: resource.bestLanguageName }) })
  ] });
}
function DisabledResourceRow({ resource, reason }) {
  const reasonId = React.useId();
  return /* @__PURE__ */ jsxRuntime.jsxs(resizable.Tooltip, { children: [
    /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipTrigger, { asChild: true, children: /* @__PURE__ */ jsxRuntime.jsxs(
      resizable.TableRow,
      {
        role: "button",
        "aria-disabled": "true",
        "aria-label": resource.displayName,
        "aria-describedby": reasonId,
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") e.preventDefault();
        },
        className: "tw:cursor-not-allowed tw:border-0 tw:opacity-50 tw:hover:bg-transparent",
        children: [
          /* @__PURE__ */ jsxRuntime.jsxs(resizable.TableCell, { className: "tw:border-0 tw:px-1 tw:py-1", children: [
            /* @__PURE__ */ jsxRuntime.jsx(lucideReact.Lock, { className: "tw:h-3.5 tw:w-3.5", "aria-hidden": true }),
            /* @__PURE__ */ jsxRuntime.jsx("span", { id: reasonId, className: "tw:sr-only", children: reason })
          ] }),
          /* @__PURE__ */ jsxRuntime.jsx(ResourceRowCells, { resource })
        ]
      }
    ) }),
    /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipContent, { className: "tw:max-w-xs", children: reason })
  ] });
}
function ResourceSection({
  label,
  caption,
  resources,
  onSelect,
  onRemove,
  getRemoveLabel,
  indicator,
  indicatorLabel,
  getDisabledReason
}) {
  const captionId = React.useId();
  if (resources.length === 0) return void 0;
  const IndicatorIcon = indicator === "lock" ? lucideReact.Lock : lucideReact.Check;
  return /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
    /* @__PURE__ */ jsxRuntime.jsx(resizable.TableRow, { className: "tw:border-0 tw:hover:bg-transparent", children: /* @__PURE__ */ jsxRuntime.jsx(resizable.TableCell, { colSpan: 4, className: "tw:border-0 tw:pt-4 tw:pb-0", children: /* @__PURE__ */ jsxRuntime.jsx(resizable.Label, { className: "tw:text-xs tw:tracking-wider tw:text-muted-foreground tw:uppercase", children: label }) }) }),
    caption && /* @__PURE__ */ jsxRuntime.jsx(resizable.TableRow, { className: "tw:border-0 tw:hover:bg-transparent", children: /* @__PURE__ */ jsxRuntime.jsx(
      resizable.TableCell,
      {
        id: captionId,
        colSpan: 4,
        className: "tw:border-0 tw:pt-0 tw:pb-1 tw:text-xs tw:whitespace-normal tw:text-muted-foreground",
        children: caption
      }
    ) }),
    resources.map((r) => {
      const disabledReason = getDisabledReason == null ? void 0 : getDisabledReason(r);
      if (disabledReason)
        return /* @__PURE__ */ jsxRuntime.jsx(DisabledResourceRow, { resource: r, reason: disabledReason }, r.dblEntryUid);
      return /* @__PURE__ */ jsxRuntime.jsxs(
        resizable.TableRow,
        {
          className: onSelect ? "tw:cursor-pointer tw:border-0" : "tw:cursor-default tw:border-0 tw:hover:bg-transparent",
          role: onSelect ? "button" : void 0,
          "aria-label": onSelect ? r.displayName : void 0,
          "aria-describedby": onSelect && caption ? captionId : void 0,
          onClick: onSelect ? () => onSelect(r) : void 0,
          onMouseDown: onSelect ? void 0 : (e) => e.preventDefault(),
          onKeyDown: onSelect ? (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect(r);
            }
          } : void 0,
          children: [
            /* @__PURE__ */ jsxRuntime.jsx(resizable.TableCell, { className: "tw:border-0 tw:px-1 tw:py-1", children: onRemove ? /* @__PURE__ */ jsxRuntime.jsxs(resizable.Tooltip, { children: [
              /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipTrigger, { asChild: true, children: /* @__PURE__ */ jsxRuntime.jsx(
                resizable.Button,
                {
                  variant: "ghost",
                  size: "icon-xs",
                  className: "tw:size-5",
                  "aria-label": (getRemoveLabel == null ? void 0 : getRemoveLabel(r)) ?? r.displayName,
                  "aria-describedby": caption ? captionId : void 0,
                  onClick: () => onRemove(r),
                  children: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.X, { className: "tw:h-3.5 tw:w-3.5", "aria-hidden": true })
                }
              ) }),
              /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipContent, { children: (getRemoveLabel == null ? void 0 : getRemoveLabel(r)) ?? r.displayName })
            ] }) : indicator && /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
              /* @__PURE__ */ jsxRuntime.jsx(IndicatorIcon, { className: "tw:h-3.5 tw:w-3.5", "aria-hidden": true }),
              /* @__PURE__ */ jsxRuntime.jsx("span", { className: "tw:sr-only", children: indicatorLabel ?? label })
            ] }) }),
            /* @__PURE__ */ jsxRuntime.jsx(ResourceRowCells, { resource: r })
          ]
        },
        r.dblEntryUid
      );
    })
  ] });
}
function getResourcePickerBodyState(input) {
  if (input.isResourcesLoading) return "loading";
  if (!input.hasNoResults) return "list";
  if (input.canClearFiltersHelp) return "filteredEmpty";
  if (input.hasResourcesError) return "error";
  if (input.areDownloadsUnavailable) return "downloadsUnavailable";
  return "empty";
}
function matchesSearch(resource, searchText) {
  if (!searchText) return true;
  const lower = searchText.toLowerCase();
  return resource.displayName.toLowerCase().includes(lower) || resource.fullName.toLowerCase().includes(lower) || resource.bestLanguageName.toLowerCase().includes(lower);
}
function ResourcePickerDialog({
  allResources,
  isResourcesLoading,
  hasResourcesError,
  onRetryResources,
  areDownloadsUnavailable,
  resourceType,
  selectedResourceIds,
  teamResourceIds,
  notice,
  allowSelectingInstalled = true,
  localizedStrings,
  allowDeselect,
  getDisabledReason,
  onSelect,
  onRemove,
  searchInputRef: externalSearchInputRef
}) {
  const [searchText, setSearchText] = React.useState("");
  const [selectedLanguages, setSelectedLanguages] = React.useState([]);
  const ownSearchInputRef = React.useRef(null);
  const searchInputRef = externalSearchInputRef ?? ownSearchInputRef;
  const clearFilters = React.useCallback(() => {
    var _a;
    setSearchText("");
    setSelectedLanguages([]);
    (_a = searchInputRef.current) == null ? void 0 : _a.focus();
  }, [searchInputRef]);
  const typeScopedResources = React.useMemo(
    () => allResources.filter((r) => matchesResourceType(r, resourceType)).sort(compareResourcesForPicker),
    [allResources, resourceType]
  );
  const languageOptions = React.useMemo(
    () => buildLanguageFilterOptions(typeScopedResources),
    [typeScopedResources]
  );
  const { offered: effectiveLanguages, held: heldLanguages } = React.useMemo(
    () => partitionFilterSelection(selectedLanguages, languageOptions),
    [selectedLanguages, languageOptions]
  );
  const handleLanguagesChange = React.useCallback(
    (languages) => setSelectedLanguages([...heldLanguages, ...languages]),
    [heldLanguages]
  );
  const filteredResources = React.useMemo(
    () => typeScopedResources.filter((r) => matchesSearch(r, searchText)).filter(
      (r) => effectiveLanguages.length === 0 || effectiveLanguages.includes(r.bestLanguageName)
    ),
    [typeScopedResources, searchText, effectiveLanguages]
  );
  const alreadySelected = React.useMemo(
    () => filteredResources.filter((r) => selectedResourceIds == null ? void 0 : selectedResourceIds.includes(r.dblEntryUid)),
    [filteredResources, selectedResourceIds]
  );
  const isSelectionSplit = teamResourceIds !== void 0;
  const teamSelected = React.useMemo(
    () => alreadySelected.filter((r) => teamResourceIds == null ? void 0 : teamResourceIds.includes(r.dblEntryUid)),
    [alreadySelected, teamResourceIds]
  );
  const userSelected = React.useMemo(
    () => alreadySelected.filter((r) => !(teamResourceIds == null ? void 0 : teamResourceIds.includes(r.dblEntryUid))),
    [alreadySelected, teamResourceIds]
  );
  const installed = React.useMemo(
    () => filteredResources.filter((r) => r.installed && !(selectedResourceIds == null ? void 0 : selectedResourceIds.includes(r.dblEntryUid))),
    [filteredResources, selectedResourceIds]
  );
  const toDownload = React.useMemo(
    () => filteredResources.filter(
      (r) => !r.installed && !(selectedResourceIds == null ? void 0 : selectedResourceIds.includes(r.dblEntryUid))
    ),
    [filteredResources, selectedResourceIds]
  );
  const pagingResetKey = JSON.stringify([searchText, effectiveLanguages, resourceType]);
  const {
    visibleItems: visibleToDownload,
    sentinelRef,
    hasMore
  } = useProgressiveList(toDownload, pagingResetKey);
  const hasNoResults = alreadySelected.length === 0 && installed.length === 0 && toDownload.length === 0;
  const titleText = localizeString$1(localizedStrings, "%resourcePicker_title%");
  const canRemoveOwn = isSelectionSplit && !!onRemove && typeScopedResources.some(
    (r) => (selectedResourceIds == null ? void 0 : selectedResourceIds.includes(r.dblEntryUid)) && !(teamResourceIds == null ? void 0 : teamResourceIds.includes(r.dblEntryUid))
  );
  const descriptionText = localizeString$1(
    localizedStrings,
    canRemoveOwn ? "%resourcePicker_description_withRemove%" : "%resourcePicker_description%"
  );
  const searchPlaceholder = localizeString$1(localizedStrings, "%resourcePicker_search_placeholder%");
  const anyLanguageText = localizeString$1(localizedStrings, "%resourcePicker_language_filter_any%");
  const languageSearchPlaceholder = localizeString$1(
    localizedStrings,
    "%resourcePicker_language_filter_search_placeholder%"
  );
  const noLanguagesText = localizeString$1(
    localizedStrings,
    "%resourcePicker_language_filter_no_results%"
  );
  const alreadySelectedLabel = localizeString$1(
    localizedStrings,
    "%resourcePicker_section_already_selected%"
  );
  const teamLabel = localizeString$1(localizedStrings, "%resourcePicker_section_team%");
  const teamCaption = localizeString$1(localizedStrings, "%resourcePicker_section_team_caption%");
  const teamLockLabel = localizeString$1(localizedStrings, "%resourcePicker_teamLock%");
  const userLabel = localizeString$1(localizedStrings, "%resourcePicker_section_user%");
  const userCaption = localizeString$1(localizedStrings, "%resourcePicker_section_user_caption%");
  const removeFromListTemplate = localizeString$1(
    localizedStrings,
    "%resourcePicker_removeFromList%"
  );
  const getRemoveLabel = (resource) => platformBibleUtils.formatReplacementString(removeFromListTemplate, { resourceName: resource.displayName });
  const installedLabel = localizeString$1(localizedStrings, "%resourcePicker_section_installed%");
  const toDownloadLabel = localizeString$1(
    localizedStrings,
    "%resourcePicker_section_available_to_download%"
  );
  const noResultsText = localizeString$1(localizedStrings, "%resourcePicker_no_results%");
  const loadErrorText = localizeString$1(localizedStrings, "%resourcePicker_load_error%");
  const retryText = localizeString$1(localizedStrings, "%resourcePicker_retry%");
  const noResultsFilteredText = localizeString$1(
    localizedStrings,
    "%resourcePicker_no_results_filtered%"
  );
  const clearFiltersText = localizeString$1(localizedStrings, "%resourcePicker_clear_filters%");
  const downloadsUnavailableText = localizeString$1(
    localizedStrings,
    "%resourcePicker_downloads_unavailable%"
  );
  const showingCountTemplate = localizeString$1(localizedStrings, "%resourcePicker_showing_count%");
  const isLanguageFiltered = effectiveLanguages.length > 0 && typeScopedResources.some((r) => !effectiveLanguages.includes(r.bestLanguageName));
  const isFiltered = searchText.length > 0 || isLanguageFiltered;
  const customLanguageSelectText = React.useMemo(() => {
    var _a;
    if (!isLanguageFiltered) return anyLanguageText;
    if (effectiveLanguages.length === 1)
      return ((_a = languageOptions.find((option) => option.value === effectiveLanguages[0])) == null ? void 0 : _a.label) ?? effectiveLanguages[0];
    return platformBibleUtils.formatReplacementString(
      localizeString$1(localizedStrings, "%resourcePicker_language_filter_multipleSelected%"),
      {
        selectCount: effectiveLanguages.length
      }
    );
  }, [isLanguageFiltered, effectiveLanguages, languageOptions, anyLanguageText, localizedStrings]);
  const canClearFiltersHelp = isFiltered && typeScopedResources.length > 0;
  const areFiltersInert = !!isResourcesLoading || !!hasResourcesError || typeScopedResources.length === 0;
  const wereFiltersInert = React.useRef(areFiltersInert);
  React.useEffect(() => {
    const filtersJustBecameUsable = wereFiltersInert.current && !areFiltersInert;
    wereFiltersInert.current = areFiltersInert;
    if (!filtersJustBecameUsable) return;
    const searchInput = searchInputRef.current;
    if (!searchInput || searchInput.disabled) return;
    const { activeElement } = document;
    const isParkedOnShell = !activeElement || activeElement === document.body || activeElement.getAttribute("data-slot") === "dialog-content";
    if (isParkedOnShell) searchInput.focus();
  }, [areFiltersInert, searchInputRef]);
  const bodyState = getResourcePickerBodyState({
    isResourcesLoading: !!isResourcesLoading,
    hasResourcesError: !!hasResourcesError,
    hasNoResults,
    canClearFiltersHelp,
    areDownloadsUnavailable: !!areDownloadsUnavailable
  });
  return /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
    /* @__PURE__ */ jsxRuntime.jsxs(resizable.DialogHeader, { className: "tw:px-4 tw:pt-4", children: [
      /* @__PURE__ */ jsxRuntime.jsx(resizable.DialogTitle, { children: titleText }),
      /* @__PURE__ */ jsxRuntime.jsx(resizable.DialogDescription, { className: "tw:sr-only", children: descriptionText })
    ] }),
    /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "tw:flex tw:gap-2 tw:p-4", children: [
      /* @__PURE__ */ jsxRuntime.jsx(
        resizable.SearchBar,
        {
          ref: searchInputRef,
          value: searchText,
          onSearch: setSearchText,
          placeholder: searchPlaceholder,
          isFullWidth: true,
          isDisabled: areFiltersInert
        }
      ),
      /* @__PURE__ */ jsxRuntime.jsx(
        resizable.MultiSelectComboBox,
        {
          entries: languageOptions,
          selected: effectiveLanguages,
          onChange: handleLanguagesChange,
          customSelectedText: customLanguageSelectText,
          placeholder: anyLanguageText,
          searchPlaceholder: languageSearchPlaceholder,
          commandEmptyMessage: noLanguagesText,
          variant: "outline",
          isDisabled: areFiltersInert,
          sortSelected: true,
          showScrollCue: true
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntime.jsx("div", { role: "status", children: notice && /* @__PURE__ */ jsxRuntime.jsx(
      resizable.Alert,
      {
        role: void 0,
        className: "tw:mx-4 tw:mb-2 tw:w-auto tw:bg-muted tw:text-muted-foreground",
        children: /* @__PURE__ */ jsxRuntime.jsx(resizable.AlertDescription, { children: notice })
      }
    ) }),
    isFiltered && (bodyState === "list" || bodyState === "filteredEmpty") && /* @__PURE__ */ jsxRuntime.jsx("p", { className: "tw:px-4 tw:pb-1 tw:text-end tw:text-xs tw:text-muted-foreground", children: platformBibleUtils.formatReplacementString(showingCountTemplate, {
      filtered: filteredResources.length,
      total: typeScopedResources.length
    }) }),
    /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "tw:min-h-0 tw:flex-1 tw:overflow-x-hidden tw:overflow-y-auto tw:px-4 tw:pb-4", children: [
      bodyState === "loading" && /* @__PURE__ */ jsxRuntime.jsx("p", { className: "tw:py-8 tw:text-center", children: /* @__PURE__ */ jsxRuntime.jsx(resizable.Spinner, {}) }),
      bodyState === "error" && /* @__PURE__ */ jsxRuntime.jsx(
        resizable.RetryableErrorView,
        {
          icon: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.CloudOff, {}),
          message: loadErrorText,
          retryLabel: retryText,
          onRetry: onRetryResources
        }
      ),
      bodyState === "filteredEmpty" && /* @__PURE__ */ jsxRuntime.jsx(
        resizable.RetryableErrorView,
        {
          role: "status",
          icon: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.SearchX, {}),
          message: noResultsFilteredText,
          retryLabel: clearFiltersText,
          onRetry: clearFilters
        }
      ),
      bodyState === "downloadsUnavailable" && /* @__PURE__ */ jsxRuntime.jsx(
        resizable.RetryableErrorView,
        {
          role: "status",
          icon: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.CloudOff, {}),
          message: downloadsUnavailableText
        }
      ),
      bodyState === "empty" && /* @__PURE__ */ jsxRuntime.jsx(resizable.EmptyState, { className: "tw:py-8 tw:text-center", message: noResultsText }),
      bodyState === "list" && /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipProvider, { children: /* @__PURE__ */ jsxRuntime.jsxs(resizable.Table, { className: "tw:table-fixed", children: [
        /* @__PURE__ */ jsxRuntime.jsxs("colgroup", { children: [
          /* @__PURE__ */ jsxRuntime.jsx("col", { className: "tw:w-7" }),
          /* @__PURE__ */ jsxRuntime.jsx("col", { className: "tw:w-1/4" }),
          /* @__PURE__ */ jsxRuntime.jsx("col", {}),
          /* @__PURE__ */ jsxRuntime.jsx("col", { className: "tw:w-1/6" })
        ] }),
        /* @__PURE__ */ jsxRuntime.jsxs(resizable.TableBody, { children: [
          isSelectionSplit ? /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
            /* @__PURE__ */ jsxRuntime.jsx(
              ResourceSection,
              {
                label: teamLabel,
                caption: teamCaption,
                resources: teamSelected,
                indicator: "lock",
                indicatorLabel: teamLockLabel
              }
            ),
            /* @__PURE__ */ jsxRuntime.jsx(
              ResourceSection,
              {
                label: userLabel,
                caption: canRemoveOwn ? userCaption : void 0,
                resources: userSelected,
                onRemove,
                getRemoveLabel,
                indicator: "check"
              }
            )
          ] }) : /* @__PURE__ */ jsxRuntime.jsx(
            ResourceSection,
            {
              label: alreadySelectedLabel,
              resources: alreadySelected,
              onSelect: allowDeselect ? onSelect : void 0,
              indicator: "check"
            }
          ),
          /* @__PURE__ */ jsxRuntime.jsx(
            ResourceSection,
            {
              label: installedLabel,
              resources: installed,
              onSelect: allowSelectingInstalled ? onSelect : void 0,
              getDisabledReason
            }
          ),
          /* @__PURE__ */ jsxRuntime.jsx(
            ResourceSection,
            {
              label: toDownloadLabel,
              resources: visibleToDownload,
              onSelect,
              getDisabledReason
            }
          ),
          hasMore && /* @__PURE__ */ jsxRuntime.jsx(resizable.TableRow, { className: "tw:border-0", children: /* @__PURE__ */ jsxRuntime.jsx(resizable.TableCell, { colSpan: 4, className: "tw:border-0 tw:p-0", children: /* @__PURE__ */ jsxRuntime.jsx("div", { ref: sentinelRef, "aria-hidden": true }) }) })
        ] })
      ] }) })
    ] })
  ] });
}
function SourceLanguageIndexedList({
  items,
  renderItem,
  renderDetailContent,
  onItemClick,
  selectedItemId: controlledSelectedId,
  emptyStateMessage = "No items found",
  detailRegionLabel = "Selected item details",
  isLoading = false,
  variant = "text",
  showSourceLanguage = false,
  showTransliteration = false,
  onCharacterPress,
  className
}) {
  const [detailItemId, setDetailItemId] = React.useState();
  const containerRef = React.useRef(null);
  const effectiveSelectedId = controlledSelectedId ?? detailItemId;
  const detailItem = React.useMemo(
    () => detailItemId ? items.find((item) => item.id === detailItemId) : void 0,
    [detailItemId, items]
  );
  const options = React.useMemo(() => items.map((item) => ({ id: item.id })), [items]);
  const handleItemSelect = (item) => {
    onItemClick == null ? void 0 : onItemClick(item);
    if (renderDetailContent) {
      setDetailItemId(item.id === detailItemId ? void 0 : item.id);
    }
  };
  const handleOptionSelect = (option) => {
    const clickedItem = items.find((item) => item.id === option.id);
    if (clickedItem) handleItemSelect(clickedItem);
  };
  const { listboxRef, activeId, handleKeyDown, focusOption } = resizable.useListbox({
    options,
    onOptionSelect: handleOptionSelect,
    onCharacterPress
  });
  const handleCloseDetail = () => {
    const closingId = detailItemId;
    setDetailItemId(void 0);
    if (closingId) {
      requestAnimationFrame(() => {
        var _a;
        focusOption(closingId);
        (_a = listboxRef.current) == null ? void 0 : _a.focus();
      });
    }
  };
  const detailPanelRef = React.useRef(null);
  React.useEffect(() => {
    if (!detailItem) return void 0;
    const node = detailPanelRef.current;
    if (!node) return void 0;
    const handleDetailKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleCloseDetail();
      }
    };
    node.addEventListener("keydown", handleDetailKeyDown);
    return () => node.removeEventListener("keydown", handleDetailKeyDown);
  }, [detailItem]);
  if (isLoading) {
    return /* @__PURE__ */ jsxRuntime.jsx("div", { className: resizable.cn("tw:flex tw:flex-col tw:gap-2 tw:p-2", className), children: Array.from({ length: 6 }, (_, i) => /* @__PURE__ */ jsxRuntime.jsx(
      resizable.Skeleton,
      {
        className: resizable.cn("tw:h-12 tw:w-full tw:rounded", {
          "tw:h-20": variant === "thumbnail"
        })
      },
      i
    )) });
  }
  if (items.length === 0) {
    return /* @__PURE__ */ jsxRuntime.jsx(
      "div",
      {
        className: resizable.cn(
          "tw:flex tw:items-center tw:justify-center tw:p-8 tw:text-sm tw:text-muted-foreground",
          className
        ),
        children: emptyStateMessage
      }
    );
  }
  const listContent = /* @__PURE__ */ jsxRuntime.jsx(
    "ul",
    {
      role: "listbox",
      tabIndex: 0,
      ref: listboxRef,
      "aria-activedescendant": activeId ?? void 0,
      className: "tw:outline-none tw:focus:ring-2 tw:focus:ring-ring tw:focus:ring-offset-1 tw:focus:ring-offset-background",
      onKeyDown: handleKeyDown,
      children: items.map((item) => {
        const isSelected = effectiveSelectedId === item.id;
        return /* @__PURE__ */ jsxRuntime.jsx(
          "li",
          {
            id: item.id,
            role: "option",
            "aria-selected": isSelected,
            tabIndex: -1,
            onClick: () => handleItemSelect(item),
            onKeyDown: (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleItemSelect(item);
              }
            },
            className: resizable.cn(
              "tw:flex tw:cursor-pointer tw:items-center tw:gap-3 tw:p-2 tw:outline-none",
              {
                "tw:bg-muted": isSelected,
                "tw:hover:bg-muted": !isSelected
              }
            ),
            children: renderItem ? renderItem(item) : /* @__PURE__ */ jsxRuntime.jsx(
              DefaultListItemContent,
              {
                item,
                variant,
                showSourceLanguage,
                showTransliteration
              }
            )
          },
          item.id
        );
      })
    }
  );
  const detailElement = renderDetailContent && detailItem ? renderDetailContent(detailItem, handleCloseDetail) : void 0;
  return /* @__PURE__ */ jsxRuntime.jsx(
    "div",
    {
      ref: containerRef,
      className: resizable.cn("tw:relative tw:flex tw:h-full tw:overflow-hidden", className),
      children: detailElement ? (
        // Side-by-side ResizablePanelGroup split per PR #2209 stories pattern: list at ~33% with
        // a draggable handle, detail at ~67%. The detail is a sibling of the list (not an overlay)
        // so all controls outside the SLI remain interactive while the detail is open.
        /* @__PURE__ */ jsxRuntime.jsxs(resizable.ResizablePanelGroup, { direction: "horizontal", className: "tw:h-full tw:w-full", children: [
          /* @__PURE__ */ jsxRuntime.jsx(resizable.ResizablePanel, { defaultSize: 33.3333, minSize: 20, children: /* @__PURE__ */ jsxRuntime.jsx("div", { className: "tw:h-full tw:overflow-y-auto", children: listContent }) }),
          /* @__PURE__ */ jsxRuntime.jsx(resizable.ResizableHandle, {}),
          /* @__PURE__ */ jsxRuntime.jsx(resizable.ResizablePanel, { defaultSize: 66.6667, minSize: 30, children: /* @__PURE__ */ jsxRuntime.jsx(
            "div",
            {
              ref: detailPanelRef,
              role: "region",
              "aria-label": detailRegionLabel,
              className: "tw:h-full tw:overflow-y-auto tw:bg-background tw:p-4",
              children: detailElement
            }
          ) })
        ] })
      ) : /* @__PURE__ */ jsxRuntime.jsx("div", { className: "tw:h-full tw:w-full tw:overflow-y-auto", children: listContent })
    }
  );
}
function DefaultListItemContent({
  item,
  variant,
  showSourceLanguage,
  showTransliteration
}) {
  return /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
    variant === "thumbnail" && item.thumbnailUrl && /* @__PURE__ */ jsxRuntime.jsx(
      "img",
      {
        src: item.thumbnailUrl,
        alt: item.thumbnailAlt ?? item.primaryText,
        className: "tw:h-14 tw:w-14 tw:shrink-0 tw:rounded tw:object-cover"
      }
    ),
    /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "tw:flex tw:flex-1 tw:items-baseline tw:gap-4 tw:overflow-hidden", children: [
      /* @__PURE__ */ jsxRuntime.jsx("span", { className: "tw:shrink-0 tw:truncate tw:text-sm", children: item.primaryText }),
      showSourceLanguage && item.sourceLanguageText && /* @__PURE__ */ jsxRuntime.jsxs("span", { className: "tw:truncate tw:text-sm tw:text-muted-foreground", children: [
        item.sourceLanguageText,
        showTransliteration && item.transliteration && /* @__PURE__ */ jsxRuntime.jsxs("span", { className: "tw:ml-1", children: [
          "(",
          item.transliteration,
          ")"
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntime.jsx(resizable.Separator, { className: "tw:absolute tw:bottom-0 tw:left-0 tw:right-0" })
  ] });
}
const SOURCE_LANGUAGE_INDEXED_LIST_STRING_KEYS = [
  "%sourceLanguageIndexedList_emptyState%",
  "%sourceLanguageIndexedList_loading%",
  "%sourceLanguageIndexedList_occurrenceCount%",
  "%sourceLanguageIndexedList_strongsCode%",
  "%sourceLanguageIndexedList_filterByDomain%",
  "%sourceLanguageIndexedList_navigationModeTree%",
  "%sourceLanguageIndexedList_navigationModeDropdown%",
  "%sourceLanguageIndexedList_backToList%"
];
function LinkedScrRefButton({
  scrRef,
  onClick,
  tooltipContent,
  ariaLabel,
  className,
  testId = "linked-scr-ref-button"
}) {
  if (scrRef === "") return void 0;
  const button = /* @__PURE__ */ jsxRuntime.jsx(
    resizable.Button,
    {
      type: "button",
      variant: "link",
      onClick,
      disabled: !onClick,
      "aria-label": ariaLabel,
      className: resizable.cn(
        // Tight, inline link-button styling — no extra padding / height. Consumers can override
        // typography (font, size) via the `className` prop.
        "tw:h-auto tw:p-0 tw:text-start tw:font-mono tw:text-sm",
        className
      ),
      "data-testid": testId,
      children: scrRef
    }
  );
  if (!tooltipContent) return button;
  return /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipProvider, { delayDuration: 0, children: /* @__PURE__ */ jsxRuntime.jsxs(resizable.Tooltip, { children: [
    /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipTrigger, { asChild: true, children: button }),
    /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipContent, { children: tooltipContent })
  ] }) });
}
const NAVIGATION_HISTORY_BUTTONS_STRING_KEYS = Object.freeze([
  "%navigationHistory_back_tooltip%",
  "%navigationHistory_forward_tooltip%",
  "%navigationHistory_backList_ariaLabel%",
  "%navigationHistory_forwardList_ariaLabel%"
]);
const localizeString = (strings, key) => strings[key] ?? key;
function NavigationHistoryButtons({
  canGoBack = false,
  canGoForward = false,
  backItems = [],
  forwardItems = [],
  onNavigate,
  localizedStrings = {},
  showKeyboardShortcuts = true,
  className,
  variant = "ghost",
  groupClassName,
  showDivider = false
}) {
  const isMac = resizable.isMacOs();
  const interfaceDirection = resizable.readDirection();
  const isRtl = interfaceDirection === "rtl";
  const [openMenu, setOpenMenu] = React.useState(void 0);
  const backButtonRef = React.useRef(null);
  const forwardButtonRef = React.useRef(null);
  const backLocalized = localizeString(localizedStrings, "%navigationHistory_back_tooltip%");
  const forwardLocalized = localizeString(localizedStrings, "%navigationHistory_forward_tooltip%");
  const backListLocalized = localizeString(
    localizedStrings,
    "%navigationHistory_backList_ariaLabel%"
  );
  const forwardListLocalized = localizeString(
    localizedStrings,
    "%navigationHistory_forwardList_ariaLabel%"
  );
  const [leftKey, rightKey] = isMac ? ["⌘[", "⌘]"] : ["Alt+←", "Alt+→"];
  const backShortcut = resizable.resolveReferenceHistoryDirection("left", interfaceDirection) === "back" ? leftKey : rightKey;
  const forwardShortcut = backShortcut === leftKey ? rightKey : leftKey;
  const renderNavButton = (direction, isFirst) => {
    const isBack = direction === "back";
    const enabled = isBack ? canGoBack : canGoForward;
    const items = isBack ? backItems : forwardItems;
    const tooltip = isBack ? backLocalized : forwardLocalized;
    const listAriaLabel = isBack ? backListLocalized : forwardListLocalized;
    const shortcut = isBack ? backShortcut : forwardShortcut;
    const buttonRef = isBack ? backButtonRef : forwardButtonRef;
    const isOpen = openMenu === direction;
    const showLeftArrow = isBack !== isRtl;
    return /* @__PURE__ */ jsxRuntime.jsxs(
      resizable.DropdownMenu,
      {
        dir: interfaceDirection,
        open: isOpen,
        onOpenChange: (open) => {
          if (!open) setOpenMenu(void 0);
        },
        children: [
          /* @__PURE__ */ jsxRuntime.jsxs(resizable.Tooltip, { children: [
            /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipTrigger, { asChild: true, children: /* @__PURE__ */ jsxRuntime.jsx(resizable.DropdownMenuTrigger, { asChild: true, children: /* @__PURE__ */ jsxRuntime.jsx(
              "span",
              {
                className: "tw:inline-flex",
                onContextMenu: (event) => {
                  event.preventDefault();
                  if (items.length > 0) setOpenMenu(direction);
                },
                children: /* @__PURE__ */ jsxRuntime.jsx(
                  resizable.Button,
                  {
                    ref: buttonRef,
                    "aria-label": tooltip,
                    "aria-haspopup": "menu",
                    "aria-expanded": isOpen,
                    "data-testid": `navigation-history-${direction}-button`,
                    className: resizable.cn(isFirst ? "tw:rounded-e-none" : "tw:rounded-s-none", className),
                    size: "icon",
                    variant,
                    disabled: !enabled,
                    onClick: () => onNavigate(isBack ? -1 : 1),
                    onKeyDown: (event) => {
                      if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown")
                        event.stopPropagation();
                    },
                    children: showLeftArrow ? /* @__PURE__ */ jsxRuntime.jsx(lucideReact.ArrowLeft, {}) : /* @__PURE__ */ jsxRuntime.jsx(lucideReact.ArrowRight, {})
                  }
                )
              }
            ) }) }),
            /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipContent, { children: /* @__PURE__ */ jsxRuntime.jsxs("p", { children: [
              tooltip,
              showKeyboardShortcuts && /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
                " ",
                /* @__PURE__ */ jsxRuntime.jsx(resizable.ShortcutKeys, { hint: shortcut })
              ] })
            ] }) })
          ] }),
          /* @__PURE__ */ jsxRuntime.jsx(
            resizable.DropdownMenuContent,
            {
              align: "start",
              "aria-label": listAriaLabel,
              "aria-labelledby": void 0,
              onCloseAutoFocus: (event) => {
                event.preventDefault();
                resizable.focusUnlessSuppressed(() => {
                  var _a;
                  return (_a = buttonRef.current) == null ? void 0 : _a.focus();
                });
              },
              children: items.map((item) => /* @__PURE__ */ jsxRuntime.jsx(resizable.DropdownMenuItem, { onSelect: () => onNavigate(item.offset), children: item.label }, item.offset))
            }
          )
        ]
      },
      direction
    );
  };
  const first = isRtl ? "forward" : "back";
  const second = isRtl ? "back" : "forward";
  return (
    // One TooltipProvider for the whole pair (rather than one per tooltip) so Radix's skip-delay
    // coordinates across both buttons — moving the pointer between them doesn't re-incur the
    // full open delay.
    /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipProvider, { children: /* @__PURE__ */ jsxRuntime.jsxs(resizable.ButtonGroup, { "data-testid": "navigation-history-buttons", className: groupClassName, children: [
      renderNavButton(first, true),
      showDivider && /* @__PURE__ */ jsxRuntime.jsx(resizable.ButtonGroupSeparator, {}),
      renderNavButton(second, false)
    ] }) })
  );
}
const BASE_OR_MODEL_TEXT_EXPLANATION_STRING_KEYS = Object.freeze([
  "%webView_modelTextPanel_emptyState_baseOrModel_intro%",
  "%webView_modelTextPanel_emptyState_baseOrModel_baseTerm%",
  "%webView_modelTextPanel_emptyState_baseOrModel_baseDefinition%",
  "%webView_modelTextPanel_emptyState_baseOrModel_modelTerm%",
  "%webView_modelTextPanel_emptyState_baseOrModel_modelDefinition%",
  "%webView_modelTextPanel_emptyState_baseOrModel_admin%"
]);
const BASE_OR_MODEL_TEXT_EXPLANATION_ENGLISH_FALLBACKS = Object.freeze({
  "%webView_modelTextPanel_emptyState_baseOrModel_intro%": "If you are not translating from the Hebrew and Greek, the Base and Model texts are the texts you are translating from:",
  "%webView_modelTextPanel_emptyState_baseOrModel_baseTerm%": "Base:",
  "%webView_modelTextPanel_emptyState_baseOrModel_baseDefinition%": 'A literal translation which expresses the wording of the Hebrew or Greek text (a word-for-word "formal equivalent," like RSV).',
  "%webView_modelTextPanel_emptyState_baseOrModel_modelTerm%": "Model:",
  "%webView_modelTextPanel_emptyState_baseOrModel_modelDefinition%": 'An idiomatic translation which expresses the meaning of the Hebrew or Greek text (a contextualized "functional equivalent," like GNB).',
  "%webView_modelTextPanel_emptyState_baseOrModel_admin%": "If you are not the project admin, you can choose a text to display as a Base or Model temporarily. When your admin makes a choice, your selection will be replaced. If you will be the only person on this project, you will need to make a selection."
});
function BaseOrModelTextExplanation({
  localizedStrings,
  className
}) {
  const text = (key) => platformBibleUtils.resolveLocalizedString(
    localizedStrings == null ? void 0 : localizedStrings[key],
    BASE_OR_MODEL_TEXT_EXPLANATION_ENGLISH_FALLBACKS[key]
  );
  const renderTermParagraph = (termKey, textKey) => /* @__PURE__ */ jsxRuntime.jsxs("p", { children: [
    /* @__PURE__ */ jsxRuntime.jsx("strong", { className: "tw:font-semibold tw:text-foreground", children: text(termKey) }),
    " ",
    text(textKey)
  ] });
  return /* @__PURE__ */ jsxRuntime.jsxs("div", { className: resizable.cn("pr-twp tw:flex tw:flex-col tw:gap-2", className), children: [
    /* @__PURE__ */ jsxRuntime.jsx("p", { children: text("%webView_modelTextPanel_emptyState_baseOrModel_intro%") }),
    renderTermParagraph(
      "%webView_modelTextPanel_emptyState_baseOrModel_baseTerm%",
      "%webView_modelTextPanel_emptyState_baseOrModel_baseDefinition%"
    ),
    renderTermParagraph(
      "%webView_modelTextPanel_emptyState_baseOrModel_modelTerm%",
      "%webView_modelTextPanel_emptyState_baseOrModel_modelDefinition%"
    ),
    /* @__PURE__ */ jsxRuntime.jsx("p", { children: text("%webView_modelTextPanel_emptyState_baseOrModel_admin%") })
  ] });
}
const TOOLTIP_DELAY_MS = 300;
const OPTION_ROWS = [
  {
    value: "Enabled",
    labelKey: "%paratextRegistration_description_internetUse_option_Enabled_2%",
    descriptionKey: "%paratextRegistration_description_internetUse_option_Enabled_details_2%",
    isEnabled: true
  },
  // The `VpnRequired_2` label key is named for the value this text was first written for. It says
  // "some" services because `Disabled` switches off ParatextData's internet use only — the app's
  // other processes keep theirs. Once the app can block them too, this option becomes "Disable all
  // Internet access", as its description says.
  {
    value: "Disabled",
    labelKey: "%paratextRegistration_description_internetUse_option_VpnRequired_2%",
    descriptionKey: "%paratextRegistration_description_internetUse_option_DisableSomeServices_details%",
    isEnabled: true
  },
  // As in Paratext 9, `VpnRequired` means blocking only where the machine's location is flagged as
  // sensitive.
  {
    value: "VpnRequired",
    labelKey: "%paratextRegistration_description_internetUse_option_BlockInSensitiveLocations%",
    descriptionKey: "%paratextRegistration_description_internetUse_option_BlockInSensitiveLocations_details%",
    isEnabled: false
  },
  {
    value: "ProxyOnly",
    labelKey: "%paratextRegistration_description_internetUse_option_ProxyOnly_2%",
    descriptionKey: "%paratextRegistration_description_internetUse_option_ProxyOnly_details%",
    isEnabled: false
  }
];
const isInternetUse = (value) => OPTION_ROWS.some((row) => row.value === value);
function isSupportedInternetUse(value) {
  return OPTION_ROWS.some((row) => row.value === value && row.isEnabled);
}
const INTERNET_ACCESS_OPTION_LIST_STRING_KEYS = [
  ...OPTION_ROWS.flatMap((row) => [row.labelKey, row.descriptionKey]),
  "%paratextRegistration_internetUse_notYetAvailable%",
  "%paratextRegistration_internetUse_unsupportedSelection_title_2%",
  "%paratextRegistration_internetUse_unsupportedSelection_description_2%"
];
function InternetAccessOptionList({
  localizedStrings,
  value,
  onChange,
  disabled
}) {
  const idPrefix = React.useId();
  const radioId = (optionValue) => `${idPrefix}-${optionValue}`;
  const descriptionId = (optionValue) => `${radioId(optionValue)}-description`;
  const selectedRow = OPTION_ROWS.find((row) => row.value === value);
  const isUnsupported = value !== void 0 && !isSupportedInternetUse(value);
  const unsupportedOptionName = selectedRow ? localizedStrings[selectedRow.labelKey] ?? selectedRow.value : value;
  return /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "tw:flex tw:flex-col tw:gap-1", children: [
    isUnsupported && // role="status" (polite), overriding Alert's assertive default: this reports a setting that
    // was already stored before the user arrived, not a change they just caused, so it should
    // not interrupt whatever a screen reader is currently reading.
    /* @__PURE__ */ jsxRuntime.jsxs(resizable.Alert, { role: "status", className: "tw:mb-2", children: [
      /* @__PURE__ */ jsxRuntime.jsx(lucideReact.TriangleAlert, {}),
      /* @__PURE__ */ jsxRuntime.jsx(resizable.AlertTitle, { children: platformBibleUtils.formatReplacementString(
        localizedStrings["%paratextRegistration_internetUse_unsupportedSelection_title_2%"] ?? "",
        { selectedOption: unsupportedOptionName }
      ) }),
      /* @__PURE__ */ jsxRuntime.jsx(resizable.AlertDescription, { children: platformBibleUtils.formatReplacementString(
        localizedStrings["%paratextRegistration_internetUse_unsupportedSelection_description_2%"] ?? "",
        { selectedOption: unsupportedOptionName }
      ) })
    ] }),
    /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipProvider, { delayDuration: TOOLTIP_DELAY_MS, children: /* @__PURE__ */ jsxRuntime.jsx(
      resizable.RadioGroup,
      {
        value: value ?? "",
        onValueChange: (v) => {
          if (isInternetUse(v)) onChange(v);
        },
        disabled,
        children: OPTION_ROWS.map((row) => (
          // `tw:relative` anchors the label's row-wide click target below.
          /* @__PURE__ */ jsxRuntime.jsxs(
            "div",
            {
              className: resizable.cn(
                "tw:relative tw:flex tw:w-full tw:items-start tw:gap-2 tw:rounded tw:px-2 tw:py-1.5",
                !disabled && row.isEnabled && "tw:hover:bg-accent"
              ),
              children: [
                /* @__PURE__ */ jsxRuntime.jsx(
                  resizable.RadioGroupItem,
                  {
                    value: row.value,
                    id: radioId(row.value),
                    "aria-describedby": descriptionId(row.value),
                    disabled: disabled || !row.isEnabled,
                    className: "tw:mt-0.5"
                  }
                ),
                /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "tw:flex tw:flex-1 tw:flex-col", children: [
                  /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "tw:flex tw:items-center tw:justify-between tw:gap-2", children: [
                    /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "tw:flex-1 tw:text-sm", children: [
                      /* @__PURE__ */ jsxRuntime.jsx(
                        "label",
                        {
                          htmlFor: radioId(row.value),
                          "aria-disabled": !row.isEnabled || void 0,
                          className: resizable.cn(
                            "tw:font-medium tw:after:absolute tw:after:inset-0",
                            row.isEnabled && !disabled ? "tw:cursor-pointer" : "tw:cursor-not-allowed tw:text-muted-foreground"
                          ),
                          children: localizedStrings[row.labelKey]
                        }
                      ),
                      /* @__PURE__ */ jsxRuntime.jsxs(resizable.Tooltip, { children: [
                        /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipTrigger, { asChild: true, children: /* @__PURE__ */ jsxRuntime.jsx(
                          resizable.Button,
                          {
                            variant: "ghost",
                            size: "icon",
                            "aria-label": localizedStrings[row.descriptionKey],
                            className: "tw:relative tw:ms-1 tw:size-5 tw:align-middle",
                            children: /* @__PURE__ */ jsxRuntime.jsx(lucideReact.Info, { className: "tw:size-3.5" })
                          }
                        ) }),
                        /* @__PURE__ */ jsxRuntime.jsx(resizable.TooltipContent, { children: localizedStrings[row.descriptionKey] })
                      ] })
                    ] }),
                    !row.isEnabled && /* @__PURE__ */ jsxRuntime.jsx(resizable.Badge, { variant: "muted", children: localizedStrings["%paratextRegistration_internetUse_notYetAvailable%"] })
                  ] }),
                  /* @__PURE__ */ jsxRuntime.jsx("span", { id: descriptionId(row.value), className: "tw:sr-only", children: localizedStrings[row.descriptionKey] })
                ] })
              ]
            },
            row.value
          )
        ))
      }
    ) })
  ] });
}
const DEVELOPER_SECTION_STRING_KEYS = [
  "%paratextRegistration_developer_section_label%",
  "%paratextRegistration_label_serverType_option_Production_2%",
  "%paratextRegistration_label_serverType_option_QualityAssurance_2%",
  "%paratextRegistration_label_serverType_option_Development_2%",
  "%paratextRegistration_label_serverType_option_Test_2%"
];
const SERVER_ROWS = [
  {
    value: "Production",
    labelKey: "%paratextRegistration_label_serverType_option_Production_2%",
    testId: "server-type-production"
  },
  {
    value: "QualityAssurance",
    labelKey: "%paratextRegistration_label_serverType_option_QualityAssurance_2%",
    testId: "server-type-quality-assurance"
  },
  {
    value: "Development",
    labelKey: "%paratextRegistration_label_serverType_option_Development_2%",
    testId: "server-type-development"
  },
  {
    value: "Test",
    labelKey: "%paratextRegistration_label_serverType_option_Test_2%",
    testId: "server-type-test"
  }
];
const isServerType = (value) => SERVER_ROWS.some((row) => row.value === value);
function DeveloperSection({
  localizedStrings,
  selectedServer,
  onServerChange,
  disabled
}) {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const idPrefix = React.useId();
  const headerId = `${idPrefix}-header`;
  const contentId = `${idPrefix}-content`;
  const radioId = (value) => `${idPrefix}-${value}`;
  return /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "tw:border-t tw:pt-2", children: [
    /* @__PURE__ */ jsxRuntime.jsxs(
      resizable.Button,
      {
        id: headerId,
        variant: "ghost",
        size: "sm",
        "aria-expanded": isExpanded,
        "aria-controls": contentId,
        className: "tw:flex tw:w-full tw:items-center tw:justify-between tw:px-2 tw:font-normal tw:text-muted-foreground",
        onClick: () => setIsExpanded((prev) => !prev),
        children: [
          /* @__PURE__ */ jsxRuntime.jsx("span", { children: localizedStrings["%paratextRegistration_developer_section_label%"] }),
          /* @__PURE__ */ jsxRuntime.jsx(
            lucideReact.ChevronDown,
            {
              className: resizable.cn("tw:size-4", "tw:transition-transform", isExpanded && "tw:rotate-180")
            }
          )
        ]
      }
    ),
    /* @__PURE__ */ jsxRuntime.jsx("div", { id: contentId, className: "tw:mt-2 tw:px-2", hidden: !isExpanded, children: /* @__PURE__ */ jsxRuntime.jsx(
      resizable.RadioGroup,
      {
        "aria-labelledby": headerId,
        value: selectedServer,
        onValueChange: (v) => {
          if (isServerType(v)) onServerChange(v);
        },
        disabled,
        children: SERVER_ROWS.map((row) => /* @__PURE__ */ jsxRuntime.jsxs(
          "div",
          {
            className: resizable.cn(
              "tw:flex tw:w-full tw:items-center tw:gap-2 tw:rounded tw:px-2 tw:py-1.5",
              !disabled && "tw:hover:bg-accent"
            ),
            children: [
              /* @__PURE__ */ jsxRuntime.jsx(
                resizable.RadioGroupItem,
                {
                  value: row.value,
                  id: radioId(row.value),
                  "data-testid": row.testId,
                  disabled
                }
              ),
              /* @__PURE__ */ jsxRuntime.jsx(resizable.Label, { htmlFor: radioId(row.value), className: "tw:flex-1 tw:cursor-pointer", children: localizedStrings[row.labelKey] })
            ]
          },
          row.value
        ))
      }
    ) })
  ] });
}
const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, [role="combobox"]';
const QUIET_ERROR_CODES = /* @__PURE__ */ new Set([
  platformBibleUtils.ABORTED,
  platformBibleUtils.RESOURCE_EXHAUSTED,
  platformBibleUtils.FAILED_PRECONDITION
]);
const KEYBOARD_FALLBACK_INSET = 8;
const MODIFIER_KEYS = /* @__PURE__ */ new Set([
  "Alt",
  "AltGraph",
  "CapsLock",
  "Control",
  "Fn",
  "FnLock",
  "Hyper",
  "Meta",
  "NumLock",
  "OS",
  "ScrollLock",
  "Shift",
  "Super",
  "Symbol",
  "SymbolLock"
]);
function isContextMenuKeyRepeat(event) {
  return event.repeat && (event.key === "ContextMenu" || event.key === "F10" && event.shiftKey);
}
function isQuietError(error) {
  return platformBibleUtils.isPlatformError(error) && error.code !== void 0 && QUIET_ERROR_CODES.has(error.code);
}
function isNode(value) {
  return typeof value === "object" && !!value && "nodeType" in value;
}
function isElement(node) {
  return node.nodeType === 1;
}
function isKeyboardRaised(event) {
  return event.button !== 2 && !isCtrlPrimaryClick(event);
}
function isCtrlPrimaryClick(event) {
  return event.button === 0 && event.ctrlKey;
}
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}
function getSelectionInside(container) {
  const selection = container.ownerDocument.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return void 0;
  if (!selection.anchorNode || !selection.focusNode) return void 0;
  if (!container.contains(selection.anchorNode) || !container.contains(selection.focusNode))
    return void 0;
  return selection;
}
function getKeyboardPosition(container) {
  var _a;
  const inset = KEYBOARD_FALLBACK_INSET;
  const place = (x, y) => ({
    x: clamp(x, inset, window.innerWidth - inset),
    y: clamp(y, inset, window.innerHeight - inset)
  });
  const doc = container.ownerDocument;
  const selection = doc.getSelection();
  const { focusNode } = selection ?? {};
  if (selection && focusNode && selection.rangeCount > 0 && container.contains(focusNode)) {
    try {
      const caret = doc.createRange();
      caret.setStart(focusNode, selection.focusOffset);
      caret.collapse(true);
      const rects = caret.getClientRects();
      if (rects.length > 0) {
        const last = rects[rects.length - 1];
        return place(last.left, last.bottom);
      }
      const bounds = (_a = caret.getBoundingClientRect) == null ? void 0 : _a.call(caret);
      if (bounds && (bounds.width > 0 || bounds.height > 0))
        return place(bounds.left, bounds.bottom);
    } catch {
    }
  }
  let box = container.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) {
    const sizedChild = Array.from(container.children).map((child) => child.getBoundingClientRect()).find((childBox) => childBox.width > 0 || childBox.height > 0);
    if (sizedChild) box = sizedChild;
  }
  return place(Math.max(box.left, 0) + inset, Math.max(box.top, 0) + inset);
}
function useEditorContextMenu(options) {
  const optionsRef = React.useRef(options);
  optionsRef.current = options;
  const openRequestsRef = React.useRef(/* @__PURE__ */ new Set());
  const dismissedRequestsRef = React.useRef(/* @__PURE__ */ new Set());
  const nextRequestIdRef = React.useRef(0);
  const isUnmountedRef = React.useRef(false);
  const reportError = React.useCallback((error) => {
    var _a, _b;
    if (isQuietError(error)) return;
    try {
      (_b = (_a = optionsRef.current).onError) == null ? void 0 : _b.call(_a, error);
    } catch {
    }
  }, []);
  const callDismissMenu = React.useCallback(() => {
    try {
      Promise.resolve(optionsRef.current.dismissMenu()).catch(reportError);
    } catch (error) {
      reportError(error);
    }
  }, [reportError]);
  const dismissOpenRequests = React.useCallback(() => {
    openRequestsRef.current.forEach((id) => dismissedRequestsRef.current.add(id));
    callDismissMenu();
  }, [callDismissMenu]);
  const dropOpenRequests = React.useCallback(() => {
    dismissOpenRequests();
    openRequestsRef.current.clear();
  }, [dismissOpenRequests]);
  const dismiss = React.useCallback(() => {
    if (openRequestsRef.current.size > 0) dismissOpenRequests();
  }, [dismissOpenRequests]);
  const isPending = React.useCallback(() => openRequestsRef.current.size > 0, []);
  React.useEffect(() => {
    isUnmountedRef.current = false;
    const openRequests = openRequestsRef.current;
    const doc = document;
    const win = window;
    const findClaimingContainer = (target) => {
      const { containerRef, isEnabled = true } = optionsRef.current;
      if (!isEnabled) return void 0;
      const container = containerRef.current;
      if (!container || !container.isConnected || !isNode(target) || !container.contains(target))
        return void 0;
      const targetElement = isElement(target) ? target : target.parentElement;
      const interactive = targetElement == null ? void 0 : targetElement.closest(INTERACTIVE_SELECTOR);
      if (interactive && interactive !== container && container.contains(interactive))
        return void 0;
      return container;
    };
    const handleContextMenu = (event) => {
      const container = findClaimingContainer(event.target);
      if (!container) return;
      const { hasNonTextSelection } = optionsRef.current;
      event.preventDefault();
      const selection = getSelectionInside(container);
      const isKeyboardInvoked = isKeyboardRaised(event);
      const request = {
        position: isKeyboardInvoked ? getKeyboardPosition(container) : { x: event.clientX, y: event.clientY },
        hasSelection: !!selection || !!(hasNonTextSelection == null ? void 0 : hasNonTextSelection()),
        selectedText: selection ? selection.toString() : "",
        isKeyboardInvoked
      };
      nextRequestIdRef.current += 1;
      const requestId = nextRequestIdRef.current;
      openRequestsRef.current.add(requestId);
      const settle = () => {
        openRequestsRef.current.delete(requestId);
        return dismissedRequestsRef.current.delete(requestId) || isUnmountedRef.current;
      };
      const run = async () => {
        var _a, _b;
        let command;
        try {
          command = await optionsRef.current.requestMenu(request);
        } catch (error) {
          settle();
          reportError(error);
          return;
        }
        const isIgnored = settle();
        if (command === void 0 || isIgnored) return;
        try {
          optionsRef.current.onPick(command, request);
        } catch (error) {
          try {
            (_b = (_a = optionsRef.current).onError) == null ? void 0 : _b.call(_a, error);
          } catch {
          }
        }
      };
      run();
    };
    const handleUserScroll = () => {
      if (openRequestsRef.current.size > 0) dismissOpenRequests();
    };
    const handlePointerDown = (event) => {
      const isRightClickPress = event.button === 2 || isCtrlPrimaryClick(event) && resizable.isMacOs();
      if (isRightClickPress && findClaimingContainer(event.target)) return;
      if (openRequestsRef.current.size > 0) dropOpenRequests();
    };
    const handleKeyDown = (event) => {
      if (openRequestsRef.current.size === 0) return;
      if (MODIFIER_KEYS.has(event.key) || isContextMenuKeyRepeat(event)) return;
      dropOpenRequests();
    };
    doc.addEventListener("contextmenu", handleContextMenu, true);
    win.addEventListener("wheel", handleUserScroll, { capture: true, passive: true });
    win.addEventListener("touchmove", handleUserScroll, { capture: true, passive: true });
    win.addEventListener("pointerdown", handlePointerDown, true);
    win.addEventListener("keydown", handleKeyDown, true);
    return () => {
      doc.removeEventListener("contextmenu", handleContextMenu, true);
      win.removeEventListener("wheel", handleUserScroll, true);
      win.removeEventListener("touchmove", handleUserScroll, true);
      win.removeEventListener("pointerdown", handlePointerDown, true);
      win.removeEventListener("keydown", handleKeyDown, true);
      isUnmountedRef.current = true;
      if (openRequests.size > 0) dismissOpenRequests();
    };
  }, [dismissOpenRequests, dropOpenRequests, reportError]);
  return { dismiss, isPending };
}
exports.ALL_BOOK_IDS = resizable.ALL_BOOK_IDS;
exports.AnchoredTabMenu = resizable.AnchoredTabMenu;
exports.LUCIDE_ICON_NAMES = resizable.LUCIDE_ICON_NAMES;
exports.LucideIcon = resizable.LucideIcon;
exports.MenuItemIcon = resizable.MenuItemIcon;
exports.NO_GROUPING = resizable.NO_GROUPING;
exports.PROJECT_SELECTOR_DEFAULT_STRINGS = resizable.PROJECT_SELECTOR_DEFAULT_STRINGS;
exports.PROJECT_SELECTOR_STRING_KEYS = resizable.PROJECT_SELECTOR_STRING_KEYS;
exports.ProjectSelector = resizable.ProjectSelector;
exports.SHARED_CONTEXT_NAMES = resizable.SHARED_CONTEXT_NAMES;
exports.SHORTCUT_KEYS_STRING_KEYS = resizable.SHORTCUT_KEYS_STRING_KEYS;
exports.ShortcutKeys = resizable.ShortcutKeys;
exports.ShortcutKeysLocalizedStringsProvider = resizable.ShortcutKeysLocalizedStringsProvider;
exports.Z_INDEX_TOOLTIP = resizable.Z_INDEX_TOOLTIP;
exports.buildBuiltInGroupingStrings = resizable.buildBuiltInGroupingStrings;
exports.buildProjectSelectorLocalizedStrings = resizable.buildProjectSelectorLocalizedStrings;
exports.buildSelectionGroupingStrings = resizable.buildSelectionGroupingStrings;
exports.captureEditorContentSnapshot = resizable.captureEditorContentSnapshot;
exports.clearPaletteSessionIfCurrent = resizable.clearPaletteSessionIfCurrent;
exports.defaultGroupings = resizable.defaultGroupings;
exports.filterAndRankPaletteItems = resizable.filterAndRankPaletteItems;
exports.focusEditorKeepingSelection = resizable.focusEditorKeepingSelection;
exports.getAvailableBookIds = resizable.getAvailableBookIds;
exports.getLeadingIconSlot = resizable.getLeadingIconSlot;
exports.getMarkerPaletteClaimedKeys = resizable.getMarkerPaletteClaimedKeys;
exports.getSharedContextKey = resizable.getSharedContextKey;
exports.handleMarkerPaletteSessionKeyDown = resizable.handleMarkerPaletteSessionKeyDown;
exports.hasEditorChanged = resizable.hasEditorChanged;
exports.isEditorContextMenuOpenFor = resizable.isEditorContextMenuOpenFor;
exports.isNoteMarker = resizable.isNoteMarker;
exports.makeBuiltInGroupings = resizable.makeBuiltInGroupings;
exports.makeSelectionGrouping = resizable.makeSelectionGrouping;
exports.markerMenuItemToPaletteItem = resizable.markerMenuItemToPaletteItem;
exports.persistDirection = resizable.persistDirection;
exports.readDirection = resizable.readDirection;
exports.refusesTypedMarkerTrigger = resizable.refusesTypedMarkerTrigger;
exports.resolveFilterCharacter = resizable.resolveFilterCharacter;
exports.routeMarkerPaletteKey = resizable.routeMarkerPaletteKey;
exports.runKeepingBrowserSelection = resizable.runKeepingBrowserSelection;
exports.runMarkerPaletteSession = resizable.runMarkerPaletteSession;
exports.stripMarkerNestingPrefix = resizable.stripMarkerNestingPrefix;
exports.summarizeSelectedBooks = resizable.summarizeSelectedBooks;
exports.useMarkerPaletteCompositionClose = resizable.useMarkerPaletteCompositionClose;
exports.useMarkerPaletteFocusOutCapture = resizable.useMarkerPaletteFocusOutCapture;
exports.useMarkerPaletteSessionWriters = resizable.useMarkerPaletteSessionWriters;
exports.BASE_OR_MODEL_TEXT_EXPLANATION_STRING_KEYS = BASE_OR_MODEL_TEXT_EXPLANATION_STRING_KEYS;
exports.BaseOrModelTextExplanation = BaseOrModelTextExplanation;
exports.DEVELOPER_SECTION_STRING_KEYS = DEVELOPER_SECTION_STRING_KEYS;
exports.DeveloperSection = DeveloperSection;
exports.INTERNET_ACCESS_OPTION_LIST_STRING_KEYS = INTERNET_ACCESS_OPTION_LIST_STRING_KEYS;
exports.InternetAccessOptionList = InternetAccessOptionList;
exports.LinkedScrRefButton = LinkedScrRefButton;
exports.NAVIGATION_HISTORY_BUTTONS_STRING_KEYS = NAVIGATION_HISTORY_BUTTONS_STRING_KEYS;
exports.NavigationHistoryButtons = NavigationHistoryButtons;
exports.RESOURCE_PICKER_DIALOG_STRING_KEYS = RESOURCE_PICKER_DIALOG_STRING_KEYS;
exports.ResourcePickerDialog = ResourcePickerDialog;
exports.SOURCE_LANGUAGE_INDEXED_LIST_STRING_KEYS = SOURCE_LANGUAGE_INDEXED_LIST_STRING_KEYS;
exports.SourceLanguageIndexedList = SourceLanguageIndexedList;
exports.buildLanguageFilterOptions = buildLanguageFilterOptions;
exports.focusResourcePickerOnOpen = focusResourcePickerOnOpen;
exports.getResourcePickerBodyState = getResourcePickerBodyState;
exports.isSupportedInternetUse = isSupportedInternetUse;
exports.matchesResourceType = matchesResourceType;
exports.partitionFilterSelection = partitionFilterSelection;
exports.useEditorContextMenu = useEditorContextMenu;
function injectStyle(css) {
  if (typeof document === "undefined") return;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);
}
injectStyle(`/*! tailwindcss v4.2.2 | MIT License | https://tailwindcss.com */
@layer properties {
  @supports (((-webkit-hyphens: none)) and (not (margin-trim: inline))) or ((-moz-orient: inline) and (not (color: rgb(from red r g b)))) {
    *, :before, :after, ::backdrop {
      --tw-translate-x: 0;
      --tw-translate-y: 0;
      --tw-translate-z: 0;
      --tw-rotate-x: initial;
      --tw-rotate-y: initial;
      --tw-rotate-z: initial;
      --tw-skew-x: initial;
      --tw-skew-y: initial;
      --tw-space-y-reverse: 0;
      --tw-space-x-reverse: 0;
      --tw-divide-x-reverse: 0;
      --tw-border-style: solid;
      --tw-divide-y-reverse: 0;
      --tw-gradient-position: initial;
      --tw-gradient-from: #0000;
      --tw-gradient-via: #0000;
      --tw-gradient-to: #0000;
      --tw-gradient-stops: initial;
      --tw-gradient-via-stops: initial;
      --tw-gradient-from-position: 0%;
      --tw-gradient-via-position: 50%;
      --tw-gradient-to-position: 100%;
      --tw-leading: initial;
      --tw-font-weight: initial;
      --tw-tracking: initial;
      --tw-ordinal: initial;
      --tw-slashed-zero: initial;
      --tw-numeric-figure: initial;
      --tw-numeric-spacing: initial;
      --tw-numeric-fraction: initial;
      --tw-shadow: 0 0 #0000;
      --tw-shadow-color: initial;
      --tw-shadow-alpha: 100%;
      --tw-inset-shadow: 0 0 #0000;
      --tw-inset-shadow-color: initial;
      --tw-inset-shadow-alpha: 100%;
      --tw-ring-color: initial;
      --tw-ring-shadow: 0 0 #0000;
      --tw-inset-ring-color: initial;
      --tw-inset-ring-shadow: 0 0 #0000;
      --tw-ring-inset: initial;
      --tw-ring-offset-width: 0px;
      --tw-ring-offset-color: #fff;
      --tw-ring-offset-shadow: 0 0 #0000;
      --tw-blur: initial;
      --tw-brightness: initial;
      --tw-contrast: initial;
      --tw-grayscale: initial;
      --tw-hue-rotate: initial;
      --tw-invert: initial;
      --tw-opacity: initial;
      --tw-saturate: initial;
      --tw-sepia: initial;
      --tw-drop-shadow: initial;
      --tw-drop-shadow-color: initial;
      --tw-drop-shadow-alpha: 100%;
      --tw-drop-shadow-size: initial;
      --tw-duration: initial;
      --tw-ease: initial;
      --tw-content: "";
      --tw-outline-style: solid;
      --tw-backdrop-blur: initial;
      --tw-backdrop-brightness: initial;
      --tw-backdrop-contrast: initial;
      --tw-backdrop-grayscale: initial;
      --tw-backdrop-hue-rotate: initial;
      --tw-backdrop-invert: initial;
      --tw-backdrop-opacity: initial;
      --tw-backdrop-saturate: initial;
      --tw-backdrop-sepia: initial;
      --tw-animation-delay: 0s;
      --tw-animation-direction: normal;
      --tw-animation-duration: initial;
      --tw-animation-fill-mode: none;
      --tw-animation-iteration-count: 1;
      --tw-enter-blur: 0;
      --tw-enter-opacity: 1;
      --tw-enter-rotate: 0;
      --tw-enter-scale: 1;
      --tw-enter-translate-x: 0;
      --tw-enter-translate-y: 0;
      --tw-exit-blur: 0;
      --tw-exit-opacity: 1;
      --tw-exit-rotate: 0;
      --tw-exit-scale: 1;
      --tw-exit-translate-x: 0;
      --tw-exit-translate-y: 0;
    }
  }
}

@layer theme {
  :root, :host {
    --tw-font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New",
    monospace;
    --tw-color-red-100: oklch(93.6% .032 17.717);
    --tw-color-red-200: oklch(88.5% .062 18.334);
    --tw-color-red-300: oklch(80.8% .114 19.571);
    --tw-color-red-400: oklch(70.4% .191 22.216);
    --tw-color-red-500: oklch(63.7% .237 25.331);
    --tw-color-red-600: oklch(57.7% .245 27.325);
    --tw-color-red-700: oklch(50.5% .213 27.518);
    --tw-color-red-800: oklch(44.4% .177 26.899);
    --tw-color-orange-100: oklch(95.4% .038 75.164);
    --tw-color-orange-800: oklch(47% .157 37.304);
    --tw-color-amber-200: oklch(92.4% .12 95.746);
    --tw-color-amber-400: oklch(82.8% .189 84.429);
    --tw-color-amber-500: oklch(76.9% .188 70.08);
    --tw-color-amber-600: oklch(66.6% .179 58.318);
    --tw-color-yellow-50: oklch(98.7% .026 102.212);
    --tw-color-yellow-100: oklch(97.3% .071 103.193);
    --tw-color-yellow-400: oklch(85.2% .199 91.936);
    --tw-color-yellow-500: oklch(79.5% .184 86.047);
    --tw-color-yellow-600: oklch(68.1% .162 75.834);
    --tw-color-yellow-700: oklch(55.4% .135 66.442);
    --tw-color-green-50: oklch(98.2% .018 155.826);
    --tw-color-green-100: oklch(96.2% .044 156.743);
    --tw-color-green-500: oklch(72.3% .219 149.579);
    --tw-color-green-600: oklch(62.7% .194 149.214);
    --tw-color-green-700: oklch(52.7% .154 150.069);
    --tw-color-green-800: oklch(44.8% .119 151.328);
    --tw-color-teal-400: oklch(77.7% .152 181.912);
    --tw-color-teal-500: oklch(70.4% .14 182.503);
    --tw-color-teal-600: oklch(60% .118 184.704);
    --tw-color-sky-400: oklch(74.6% .16 232.661);
    --tw-color-sky-500: oklch(68.5% .169 237.323);
    --tw-color-sky-600: oklch(58.8% .158 241.966);
    --tw-color-blue-50: oklch(97% .014 254.604);
    --tw-color-blue-100: oklch(93.2% .032 255.585);
    --tw-color-blue-400: oklch(70.7% .165 254.624);
    --tw-color-blue-500: oklch(62.3% .214 259.815);
    --tw-color-blue-600: oklch(54.6% .245 262.881);
    --tw-color-blue-800: oklch(42.4% .199 265.638);
    --tw-color-indigo-200: oklch(87% .065 274.039);
    --tw-color-purple-50: oklch(97.7% .014 308.299);
    --tw-color-purple-200: oklch(90.2% .063 306.703);
    --tw-color-purple-900: oklch(38.1% .176 304.987);
    --tw-color-rose-400: oklch(71.2% .194 13.428);
    --tw-color-rose-500: oklch(64.5% .246 16.439);
    --tw-color-rose-600: oklch(58.6% .253 17.585);
    --tw-color-slate-300: oklch(86.9% .022 252.894);
    --tw-color-slate-400: oklch(70.4% .04 256.788);
    --tw-color-slate-900: oklch(20.8% .042 265.755);
    --tw-color-gray-50: oklch(98.5% .002 247.839);
    --tw-color-gray-100: oklch(96.7% .003 264.542);
    --tw-color-gray-300: oklch(87.2% .01 258.338);
    --tw-color-gray-500: oklch(55.1% .027 264.364);
    --tw-color-gray-600: oklch(44.6% .03 256.802);
    --tw-color-gray-700: oklch(37.3% .034 259.733);
    --tw-color-gray-800: oklch(27.8% .033 256.848);
    --tw-color-zinc-400: oklch(70.5% .015 286.067);
    --tw-color-neutral-300: oklch(87% 0 0);
    --tw-color-black: #000;
    --tw-color-white: #fff;
    --tw-container-xs: 20rem;
    --tw-container-sm: 24rem;
    --tw-container-md: 28rem;
    --tw-container-lg: 32rem;
    --tw-container-2xl: 42rem;
    --tw-container-3xl: 48rem;
    --tw-container-4xl: 56rem;
    --tw-container-6xl: 72rem;
    --tw-text-xs: .75rem;
    --tw-text-xs--line-height: calc(1 / .75);
    --tw-text-sm: .875rem;
    --tw-text-sm--line-height: calc(1.25 / .875);
    --tw-text-base: 1rem;
    --tw-text-base--line-height: calc(1.5 / 1);
    --tw-text-lg: 1.125rem;
    --tw-text-lg--line-height: calc(1.75 / 1.125);
    --tw-text-xl: 1.25rem;
    --tw-text-xl--line-height: calc(1.75 / 1.25);
    --tw-text-2xl: 1.5rem;
    --tw-text-2xl--line-height: calc(2 / 1.5);
    --tw-text-3xl: 1.875rem;
    --tw-text-3xl--line-height: calc(2.25 / 1.875);
    --tw-text-4xl: 2.25rem;
    --tw-text-4xl--line-height: calc(2.5 / 2.25);
    --tw-text-5xl: 3rem;
    --tw-text-5xl--line-height: 1;
    --tw-font-weight-normal: 400;
    --tw-font-weight-medium: 500;
    --tw-font-weight-semibold: 600;
    --tw-font-weight-bold: 700;
    --tw-font-weight-extrabold: 800;
    --tw-tracking-tight: -.025em;
    --tw-tracking-normal: 0em;
    --tw-tracking-wider: .05em;
    --tw-tracking-widest: .1em;
    --tw-leading-tight: 1.25;
    --tw-leading-snug: 1.375;
    --tw-leading-relaxed: 1.625;
    --tw-leading-loose: 2;
    --tw-radius-xs: .125rem;
    --tw-radius-md: calc(var(--radius) * .8);
    --tw-drop-shadow-sm: 0 1px 2px #00000026;
    --tw-animate-spin: spin 1s linear infinite;
    --tw-animate-pulse: pulse 2s cubic-bezier(.4, 0, .6, 1) infinite;
    --tw-blur-xs: 4px;
    --tw-default-transition-duration: .15s;
    --tw-default-transition-timing-function: cubic-bezier(.4, 0, .2, 1);
    --tw-default-font-family: "IBM Plex Sans Variable", sans-serif;
    --tw-default-mono-font-family: var(--tw-font-mono);
  }
}

@layer base {
  .pr-twp, .pr-twp * {
    border-color: var(--border);
    outline-color: var(--ring);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .pr-twp, .pr-twp * {
      outline-color: color-mix(in oklab, var(--ring) 50%, transparent);
    }
  }

  body.pr-twp {
    background-color: var(--background);
    color: var(--foreground);
  }

  html.pr-twp {
    font-family: IBM Plex Sans Variable, sans-serif;
  }

  :where(.pr-twp, .pr-twp *), :where(.pr-twp, .pr-twp *):after, :where(.pr-twp, .pr-twp *):before, :where(.pr-twp, .pr-twp *) ::backdrop {
    box-sizing: border-box;
    border: 0 solid;
    margin: 0;
    padding: 0;
  }

  :where(.pr-twp, .pr-twp *) ::file-selector-button {
    box-sizing: border-box;
    border: 0 solid;
    margin: 0;
    padding: 0;
  }

  .pr-twp {
    -webkit-text-size-adjust: 100%;
    tab-size: 4;
    line-height: 1.5;
    font-family: var(--tw-default-font-family, ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji");
    font-feature-settings: var(--tw-default-font-feature-settings, normal);
    font-variation-settings: var(--tw-default-font-variation-settings, normal);
    -webkit-tap-highlight-color: transparent;
  }

  hr:where(.pr-twp, .pr-twp *) {
    height: 0;
    color: inherit;
    border-top-width: 1px;
  }

  abbr:where([title]):where(.pr-twp, .pr-twp *) {
    -webkit-text-decoration: underline dotted;
    text-decoration: underline dotted;
  }

  h1:where(.pr-twp, .pr-twp *), h2:where(.pr-twp, .pr-twp *), h3:where(.pr-twp, .pr-twp *), h4:where(.pr-twp, .pr-twp *), h5:where(.pr-twp, .pr-twp *), h6:where(.pr-twp, .pr-twp *) {
    font-size: inherit;
    font-weight: inherit;
  }

  a:where(.pr-twp, .pr-twp *) {
    color: inherit;
    -webkit-text-decoration: inherit;
    -webkit-text-decoration: inherit;
    -webkit-text-decoration: inherit;
    text-decoration: inherit;
  }

  b:where(.pr-twp, .pr-twp *), strong:where(.pr-twp, .pr-twp *) {
    font-weight: bolder;
  }

  code:where(.pr-twp, .pr-twp *), kbd:where(.pr-twp, .pr-twp *), samp:where(.pr-twp, .pr-twp *), pre:where(.pr-twp, .pr-twp *) {
    font-family: var(--tw-default-mono-font-family, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace);
    font-feature-settings: var(--tw-default-mono-font-feature-settings, normal);
    font-variation-settings: var(--tw-default-mono-font-variation-settings, normal);
    font-size: 1em;
  }

  small:where(.pr-twp, .pr-twp *) {
    font-size: 80%;
  }

  sub:where(.pr-twp, .pr-twp *), sup:where(.pr-twp, .pr-twp *) {
    vertical-align: baseline;
    font-size: 75%;
    line-height: 0;
    position: relative;
  }

  sub:where(.pr-twp, .pr-twp *) {
    bottom: -.25em;
  }

  sup:where(.pr-twp, .pr-twp *) {
    top: -.5em;
  }

  table:where(.pr-twp, .pr-twp *) {
    text-indent: 0;
    border-color: inherit;
    border-collapse: collapse;
  }

  :-moz-focusring:where(.pr-twp, .pr-twp *) {
    outline: auto;
  }

  progress:where(.pr-twp, .pr-twp *) {
    vertical-align: baseline;
  }

  summary:where(.pr-twp, .pr-twp *) {
    display: list-item;
  }

  ol:where(.pr-twp, .pr-twp *), ul:where(.pr-twp, .pr-twp *), menu:where(.pr-twp, .pr-twp *) {
    list-style: none;
  }

  img:where(.pr-twp, .pr-twp *), svg:where(.pr-twp, .pr-twp *), video:where(.pr-twp, .pr-twp *), canvas:where(.pr-twp, .pr-twp *), audio:where(.pr-twp, .pr-twp *), iframe:where(.pr-twp, .pr-twp *), embed:where(.pr-twp, .pr-twp *), object:where(.pr-twp, .pr-twp *) {
    vertical-align: middle;
    display: block;
  }

  img:where(.pr-twp, .pr-twp *), video:where(.pr-twp, .pr-twp *) {
    max-width: 100%;
    height: auto;
  }

  button:where(.pr-twp, .pr-twp *), input:where(.pr-twp, .pr-twp *), select:where(.pr-twp, .pr-twp *), optgroup:where(.pr-twp, .pr-twp *), textarea:where(.pr-twp, .pr-twp *) {
    font: inherit;
    font-feature-settings: inherit;
    font-variation-settings: inherit;
    letter-spacing: inherit;
    color: inherit;
    opacity: 1;
    background-color: #0000;
    border-radius: 0;
  }

  :where(.pr-twp, .pr-twp *) ::file-selector-button {
    font: inherit;
    font-feature-settings: inherit;
    font-variation-settings: inherit;
    letter-spacing: inherit;
    color: inherit;
    opacity: 1;
    background-color: #0000;
    border-radius: 0;
  }

  :where(select:is([multiple], [size])) optgroup:where(.pr-twp, .pr-twp *) {
    font-weight: bolder;
  }

  :where(select:is([multiple], [size])) optgroup option:where(.pr-twp, .pr-twp *) {
    padding-inline-start: 20px;
  }

  :where(.pr-twp, .pr-twp *) ::file-selector-button {
    margin-inline-end: 4px;
  }

  :where(.pr-twp, .pr-twp *) ::placeholder {
    opacity: 1;
  }

  @supports (not ((-webkit-appearance: -apple-pay-button))) or (contain-intrinsic-size: 1px) {
    :where(.pr-twp, .pr-twp *) ::placeholder {
      color: currentColor;
    }

    @supports (color: color-mix(in lab, red, red)) {
      :where(.pr-twp, .pr-twp *) ::placeholder {
        color: color-mix(in oklab, currentcolor 50%, transparent);
      }
    }
  }

  textarea:where(.pr-twp, .pr-twp *) {
    resize: vertical;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-search-decoration {
    -webkit-appearance: none;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-date-and-time-value {
    min-height: 1lh;
    text-align: inherit;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit {
    display: inline-flex;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit-fields-wrapper {
    padding: 0;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit {
    padding-block: 0;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit-year-field {
    padding-block: 0;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit-month-field {
    padding-block: 0;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit-day-field {
    padding-block: 0;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit-hour-field {
    padding-block: 0;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit-minute-field {
    padding-block: 0;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit-second-field {
    padding-block: 0;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit-millisecond-field {
    padding-block: 0;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-datetime-edit-meridiem-field {
    padding-block: 0;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-calendar-picker-indicator {
    line-height: 1;
  }

  :-moz-ui-invalid:where(.pr-twp, .pr-twp *) {
    box-shadow: none;
  }

  button:where(.pr-twp, .pr-twp *), input:where([type="button"], [type="reset"], [type="submit"]):where(.pr-twp, .pr-twp *) {
    appearance: button;
  }

  :where(.pr-twp, .pr-twp *) ::file-selector-button {
    appearance: button;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-inner-spin-button {
    height: auto;
  }

  :where(.pr-twp, .pr-twp *) ::-webkit-outer-spin-button {
    height: auto;
  }

  [hidden]:where(:not([hidden="until-found"])):where(.pr-twp, .pr-twp *) {
    display: none !important;
  }
}

@layer components;

@layer utilities {
  .tw\\:\\@container\\/card-header {
    container: card-header / inline-size;
  }

  .tw\\:\\@container\\/search {
    container: search / inline-size;
  }

  .tw\\:\\@container\\/toolbar {
    container: toolbar / inline-size;
  }

  .tw\\:pointer-events-auto {
    pointer-events: auto;
  }

  .tw\\:pointer-events-none {
    pointer-events: none;
  }

  .tw\\:invisible {
    visibility: hidden;
  }

  .tw\\:sr-only {
    clip-path: inset(50%);
    white-space: nowrap;
    border-width: 0;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    position: absolute;
    overflow: hidden;
  }

  .tw\\:absolute {
    position: absolute;
  }

  .tw\\:fixed {
    position: fixed;
  }

  .tw\\:relative {
    position: relative;
  }

  .tw\\:sticky {
    position: sticky;
  }

  .tw\\:inset-0 {
    inset: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:inset-x-0 {
    inset-inline: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:inset-y-0 {
    inset-block: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:inset-s-3 {
    inset-inline-start: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:start-1\\.5 {
    inset-inline-start: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:start-1\\/2 {
    inset-inline-start: 50%;
  }

  .tw\\:end-0 {
    inset-inline-end: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:end-1 {
    inset-inline-end: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:end-2 {
    inset-inline-end: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:end-3 {
    inset-inline-end: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:inset-e-0 {
    inset-inline-end: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:-top-\\[1px\\] {
    top: -1px;
  }

  .tw\\:top-0 {
    top: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:top-1 {
    top: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:top-1\\.5 {
    top: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:top-1\\/2 {
    top: 50%;
  }

  .tw\\:top-1\\/3 {
    top: 33.3333%;
  }

  .tw\\:top-2 {
    top: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:top-2\\.5 {
    top: calc(calc(var(--spacing)) * 2.5);
  }

  .tw\\:top-3\\.5 {
    top: calc(calc(var(--spacing)) * 3.5);
  }

  .tw\\:top-\\[-1px\\] {
    top: -1px;
  }

  .tw\\:top-full {
    top: 100%;
  }

  .tw\\:-right-1 {
    right: calc(calc(var(--spacing)) * -1);
  }

  .tw\\:right-0 {
    right: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:right-1 {
    right: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:right-3 {
    right: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:bottom-0 {
    bottom: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:-left-\\[1px\\] {
    left: -1px;
  }

  .tw\\:left-0 {
    left: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:left-1\\/2 {
    left: 50%;
  }

  .tw\\:left-2 {
    left: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:left-3 {
    left: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:isolate {
    isolation: isolate;
  }

  .tw\\:z-10 {
    z-index: 10;
  }

  .tw\\:z-20 {
    z-index: 20;
  }

  .tw\\:z-50 {
    z-index: 50;
  }

  .tw\\:order-first {
    order: -9999;
  }

  .tw\\:order-last {
    order: 9999;
  }

  .tw\\:col-span-1 {
    grid-column: span 1 / span 1;
  }

  .tw\\:col-span-2 {
    grid-column: span 2 / span 2;
  }

  .tw\\:col-span-3 {
    grid-column: span 3 / span 3;
  }

  .tw\\:col-start-1 {
    grid-column-start: 1;
  }

  .tw\\:col-start-2 {
    grid-column-start: 2;
  }

  .tw\\:row-span-2 {
    grid-row: span 2 / span 2;
  }

  .tw\\:row-start-1 {
    grid-row-start: 1;
  }

  .tw\\:row-start-2 {
    grid-row-start: 2;
  }

  .tw\\:m-0 {
    margin: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:m-1 {
    margin: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:m-2 {
    margin: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:-mx-1 {
    margin-inline: calc(calc(var(--spacing)) * -1);
  }

  .tw\\:-mx-4 {
    margin-inline: calc(calc(var(--spacing)) * -4);
  }

  .tw\\:mx-0 {
    margin-inline: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:mx-1 {
    margin-inline: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:mx-2 {
    margin-inline: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:mx-3\\.5 {
    margin-inline: calc(calc(var(--spacing)) * 3.5);
  }

  .tw\\:mx-4 {
    margin-inline: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:mx-8 {
    margin-inline: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:my-1 {
    margin-block: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:my-2\\.5 {
    margin-block: calc(calc(var(--spacing)) * 2.5);
  }

  .tw\\:my-4 {
    margin-block: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:my-auto {
    margin-block: auto;
  }

  .tw\\:ms-1 {
    margin-inline-start: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:ms-2 {
    margin-inline-start: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:ms-5 {
    margin-inline-start: calc(calc(var(--spacing)) * 5);
  }

  .tw\\:ms-6 {
    margin-inline-start: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:ms-auto {
    margin-inline-start: auto;
  }

  .tw\\:-me-0\\.5 {
    margin-inline-end: calc(calc(var(--spacing)) * -.5);
  }

  .tw\\:me-1 {
    margin-inline-end: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:me-2 {
    margin-inline-end: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:prose {
    color: var(--tw-prose-body);
    max-width: 65ch;
  }

  .tw\\:prose :where(p):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.25em;
    margin-bottom: 1.25em;
  }

  .tw\\:prose :where([class~="lead"]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-lead);
    margin-top: 1.2em;
    margin-bottom: 1.2em;
    font-size: 1.25em;
    line-height: 1.6;
  }

  .tw\\:prose :where(a):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-links);
    font-weight: 500;
    text-decoration: underline;
  }

  .tw\\:prose :where(strong):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-bold);
    font-weight: 600;
  }

  .tw\\:prose :where(a strong):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose :where(blockquote strong):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose :where(thead th strong):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: inherit;
  }

  .tw\\:prose :where(ol):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.25em;
    margin-bottom: 1.25em;
    padding-inline-start: 1.625em;
    list-style-type: decimal;
  }

  .tw\\:prose :where(ol[type="A"]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    list-style-type: upper-alpha;
  }

  .tw\\:prose :where(ol[type="a"]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    list-style-type: lower-alpha;
  }

  .tw\\:prose :where(ol[type="A" s]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    list-style-type: upper-alpha;
  }

  .tw\\:prose :where(ol[type="a" s]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    list-style-type: lower-alpha;
  }

  .tw\\:prose :where(ol[type="I"]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    list-style-type: upper-roman;
  }

  .tw\\:prose :where(ol[type="i"]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    list-style-type: lower-roman;
  }

  .tw\\:prose :where(ol[type="I" s]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    list-style-type: upper-roman;
  }

  .tw\\:prose :where(ol[type="i" s]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    list-style-type: lower-roman;
  }

  .tw\\:prose :where(ol[type="1"]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    list-style-type: decimal;
  }

  .tw\\:prose :where(ul):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.25em;
    margin-bottom: 1.25em;
    padding-inline-start: 1.625em;
    list-style-type: disc;
  }

  .tw\\:prose :where(ol > li):not(:where([class~="not-prose"], [class~="not-prose"] *))::marker {
    color: var(--tw-prose-counters);
    font-weight: 400;
  }

  .tw\\:prose :where(ul > li):not(:where([class~="not-prose"], [class~="not-prose"] *))::marker {
    color: var(--tw-prose-bullets);
  }

  .tw\\:prose :where(dt):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-headings);
    margin-top: 1.25em;
    font-weight: 600;
  }

  .tw\\:prose :where(hr):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    border-color: var(--tw-prose-hr);
    border-top-width: 1px;
    margin-top: 3em;
    margin-bottom: 3em;
  }

  .tw\\:prose :where(blockquote):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-quotes);
    border-inline-start-width: .25rem;
    border-inline-start-color: var(--tw-prose-quote-borders);
    quotes: "“""”""‘""’";
    margin-top: 1.6em;
    margin-bottom: 1.6em;
    padding-inline-start: 1em;
    font-style: italic;
    font-weight: 500;
  }

  .tw\\:prose :where(blockquote p:first-of-type):not(:where([class~="not-prose"], [class~="not-prose"] *)):before {
    content: open-quote;
  }

  .tw\\:prose :where(blockquote p:last-of-type):not(:where([class~="not-prose"], [class~="not-prose"] *)):after {
    content: close-quote;
  }

  .tw\\:prose :where(h1):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-headings);
    margin-top: 0;
    margin-bottom: .888889em;
    font-size: 2.25em;
    font-weight: 800;
    line-height: 1.11111;
  }

  .tw\\:prose :where(h1 strong):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: inherit;
    font-weight: 900;
  }

  .tw\\:prose :where(h2):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-headings);
    margin-top: 2em;
    margin-bottom: 1em;
    font-size: 1.5em;
    font-weight: 700;
    line-height: 1.33333;
  }

  .tw\\:prose :where(h2 strong):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: inherit;
    font-weight: 800;
  }

  .tw\\:prose :where(h3):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-headings);
    margin-top: 1.6em;
    margin-bottom: .6em;
    font-size: 1.25em;
    font-weight: 600;
    line-height: 1.6;
  }

  .tw\\:prose :where(h3 strong):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: inherit;
    font-weight: 700;
  }

  .tw\\:prose :where(h4):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-headings);
    margin-top: 1.5em;
    margin-bottom: .5em;
    font-weight: 600;
    line-height: 1.5;
  }

  .tw\\:prose :where(h4 strong):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: inherit;
    font-weight: 700;
  }

  .tw\\:prose :where(img):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 2em;
    margin-bottom: 2em;
  }

  .tw\\:prose :where(picture):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 2em;
    margin-bottom: 2em;
    display: block;
  }

  .tw\\:prose :where(video):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 2em;
    margin-bottom: 2em;
  }

  .tw\\:prose :where(kbd):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-kbd);
    box-shadow: 0 0 0 1px rgb(var(--tw-prose-kbd-shadows) / 10%), 0 3px 0 rgb(var(--tw-prose-kbd-shadows) / 10%);
    padding-top: .1875em;
    padding-inline-end: .375em;
    padding-bottom: .1875em;
    border-radius: .3125rem;
    padding-inline-start: .375em;
    font-family: inherit;
    font-size: .875em;
    font-weight: 500;
  }

  .tw\\:prose :where(code):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-code);
    font-size: .875em;
    font-weight: 600;
  }

  .tw\\:prose :where(code):not(:where([class~="not-prose"], [class~="not-prose"] *)):before, .tw\\:prose :where(code):not(:where([class~="not-prose"], [class~="not-prose"] *)):after {
    content: "\`";
  }

  .tw\\:prose :where(a code):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose :where(h1 code):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: inherit;
  }

  .tw\\:prose :where(h2 code):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: inherit;
    font-size: .875em;
  }

  .tw\\:prose :where(h3 code):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: inherit;
    font-size: .9em;
  }

  .tw\\:prose :where(h4 code):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose :where(blockquote code):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose :where(thead th code):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: inherit;
  }

  .tw\\:prose :where(pre):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-pre-code);
    background-color: var(--tw-prose-pre-bg);
    padding-top: .857143em;
    padding-inline-end: 1.14286em;
    padding-bottom: .857143em;
    border-radius: .375rem;
    margin-top: 1.71429em;
    margin-bottom: 1.71429em;
    padding-inline-start: 1.14286em;
    font-size: .875em;
    font-weight: 400;
    line-height: 1.71429;
    overflow-x: auto;
  }

  .tw\\:prose :where(pre code):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    font-weight: inherit;
    color: inherit;
    font-size: inherit;
    font-family: inherit;
    line-height: inherit;
    background-color: #0000;
    border-width: 0;
    border-radius: 0;
    padding: 0;
  }

  .tw\\:prose :where(pre code):not(:where([class~="not-prose"], [class~="not-prose"] *)):before, .tw\\:prose :where(pre code):not(:where([class~="not-prose"], [class~="not-prose"] *)):after {
    content: none;
  }

  .tw\\:prose :where(table):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    table-layout: auto;
    width: 100%;
    margin-top: 2em;
    margin-bottom: 2em;
    font-size: .875em;
    line-height: 1.71429;
  }

  .tw\\:prose :where(thead):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    border-bottom-width: 1px;
    border-bottom-color: var(--tw-prose-th-borders);
  }

  .tw\\:prose :where(thead th):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-headings);
    vertical-align: bottom;
    padding-inline-end: .571429em;
    padding-bottom: .571429em;
    padding-inline-start: .571429em;
    font-weight: 600;
  }

  .tw\\:prose :where(tbody tr):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    border-bottom-width: 1px;
    border-bottom-color: var(--tw-prose-td-borders);
  }

  .tw\\:prose :where(tbody tr:last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    border-bottom-width: 0;
  }

  .tw\\:prose :where(tbody td):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    vertical-align: baseline;
  }

  .tw\\:prose :where(tfoot):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    border-top-width: 1px;
    border-top-color: var(--tw-prose-th-borders);
  }

  .tw\\:prose :where(tfoot td):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    vertical-align: top;
  }

  .tw\\:prose :where(th, td):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    text-align: start;
  }

  .tw\\:prose :where(figure > *):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 0;
    margin-bottom: 0;
  }

  .tw\\:prose :where(figcaption):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    color: var(--tw-prose-captions);
    margin-top: .857143em;
    font-size: .875em;
    line-height: 1.42857;
  }

  .tw\\:prose {
    --tw-prose-body: var(--foreground);
    --tw-prose-headings: var(--foreground);
    --tw-prose-lead: var(--muted-foreground);
    --tw-prose-links: var(--primary);
    --tw-prose-bold: var(--foreground);
    --tw-prose-counters: var(--muted-foreground);
    --tw-prose-bullets: var(--muted-foreground);
    --tw-prose-hr: var(--border);
    --tw-prose-quotes: var(--foreground);
    --tw-prose-quote-borders: var(--border);
    --tw-prose-captions: var(--muted-foreground);
    --tw-prose-kbd: oklch(21% .034 264.665);
    --tw-prose-kbd-shadows: NaN NaN NaN;
    --tw-prose-code: var(--foreground);
    --tw-prose-pre-code: var(--muted-foreground);
    --tw-prose-pre-bg: var(--muted);
    --tw-prose-th-borders: var(--border);
    --tw-prose-td-borders: var(--border);
    --tw-prose-invert-body: var(--foreground);
    --tw-prose-invert-headings: var(--foreground);
    --tw-prose-invert-lead: var(--muted-foreground);
    --tw-prose-invert-links: var(--primary);
    --tw-prose-invert-bold: var(--foreground);
    --tw-prose-invert-counters: var(--muted-foreground);
    --tw-prose-invert-bullets: var(--muted-foreground);
    --tw-prose-invert-hr: var(--border);
    --tw-prose-invert-quotes: var(--foreground);
    --tw-prose-invert-quote-borders: var(--border);
    --tw-prose-invert-captions: var(--muted-foreground);
    --tw-prose-invert-kbd: #fff;
    --tw-prose-invert-kbd-shadows: 255 255 255;
    --tw-prose-invert-code: var(--foreground);
    --tw-prose-invert-pre-code: var(--muted-foreground);
    --tw-prose-invert-pre-bg: var(--muted);
    --tw-prose-invert-th-borders: var(--border);
    --tw-prose-invert-td-borders: var(--border);
    font-size: 1rem;
    line-height: 1.75;
  }

  .tw\\:prose :where(picture > img):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 0;
    margin-bottom: 0;
  }

  .tw\\:prose :where(li):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: .5em;
    margin-bottom: .5em;
  }

  .tw\\:prose :where(ol > li):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose :where(ul > li):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-start: .375em;
  }

  .tw\\:prose :where(.tw\\:prose > ul > li p):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: .75em;
    margin-bottom: .75em;
  }

  .tw\\:prose :where(.tw\\:prose > ul > li > p:first-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.25em;
  }

  .tw\\:prose :where(.tw\\:prose > ul > li > p:last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-bottom: 1.25em;
  }

  .tw\\:prose :where(.tw\\:prose > ol > li > p:first-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.25em;
  }

  .tw\\:prose :where(.tw\\:prose > ol > li > p:last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-bottom: 1.25em;
  }

  .tw\\:prose :where(ul ul, ul ol, ol ul, ol ol):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: .75em;
    margin-bottom: .75em;
  }

  .tw\\:prose :where(dl):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.25em;
    margin-bottom: 1.25em;
  }

  .tw\\:prose :where(dd):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: .5em;
    padding-inline-start: 1.625em;
  }

  .tw\\:prose :where(hr + *):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose :where(h2 + *):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose :where(h3 + *):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose :where(h4 + *):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 0;
  }

  .tw\\:prose :where(thead th:first-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-start: 0;
  }

  .tw\\:prose :where(thead th:last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-end: 0;
  }

  .tw\\:prose :where(tbody td, tfoot td):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-top: .571429em;
    padding-inline-end: .571429em;
    padding-bottom: .571429em;
    padding-inline-start: .571429em;
  }

  .tw\\:prose :where(tbody td:first-child, tfoot td:first-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-start: 0;
  }

  .tw\\:prose :where(tbody td:last-child, tfoot td:last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-end: 0;
  }

  .tw\\:prose :where(figure):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 2em;
    margin-bottom: 2em;
  }

  .tw\\:prose :where(.tw\\:prose > :first-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 0;
  }

  .tw\\:prose :where(.tw\\:prose > :last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-bottom: 0;
  }

  .tw\\:prose-sm {
    font-size: .875rem;
    line-height: 1.71429;
  }

  .tw\\:prose-sm :where(p):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.14286em;
    margin-bottom: 1.14286em;
  }

  .tw\\:prose-sm :where([class~="lead"]):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: .888889em;
    margin-bottom: .888889em;
    font-size: 1.28571em;
    line-height: 1.55556;
  }

  .tw\\:prose-sm :where(blockquote):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.33333em;
    margin-bottom: 1.33333em;
    padding-inline-start: 1.11111em;
  }

  .tw\\:prose-sm :where(h1):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 0;
    margin-bottom: .8em;
    font-size: 2.14286em;
    line-height: 1.2;
  }

  .tw\\:prose-sm :where(h2):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.6em;
    margin-bottom: .8em;
    font-size: 1.42857em;
    line-height: 1.4;
  }

  .tw\\:prose-sm :where(h3):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.55556em;
    margin-bottom: .444444em;
    font-size: 1.28571em;
    line-height: 1.55556;
  }

  .tw\\:prose-sm :where(h4):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.42857em;
    margin-bottom: .571429em;
    line-height: 1.42857;
  }

  .tw\\:prose-sm :where(img):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose-sm :where(picture):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.71429em;
    margin-bottom: 1.71429em;
  }

  .tw\\:prose-sm :where(picture > img):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 0;
    margin-bottom: 0;
  }

  .tw\\:prose-sm :where(video):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.71429em;
    margin-bottom: 1.71429em;
  }

  .tw\\:prose-sm :where(kbd):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-top: .142857em;
    padding-inline-end: .357143em;
    padding-bottom: .142857em;
    border-radius: .3125rem;
    padding-inline-start: .357143em;
    font-size: .857143em;
  }

  .tw\\:prose-sm :where(code):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    font-size: .857143em;
  }

  .tw\\:prose-sm :where(h2 code):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    font-size: .9em;
  }

  .tw\\:prose-sm :where(h3 code):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    font-size: .888889em;
  }

  .tw\\:prose-sm :where(pre):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-top: .666667em;
    padding-inline-end: 1em;
    padding-bottom: .666667em;
    border-radius: .25rem;
    margin-top: 1.66667em;
    margin-bottom: 1.66667em;
    padding-inline-start: 1em;
    font-size: .857143em;
    line-height: 1.66667;
  }

  .tw\\:prose-sm :where(ol):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose-sm :where(ul):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.14286em;
    margin-bottom: 1.14286em;
    padding-inline-start: 1.57143em;
  }

  .tw\\:prose-sm :where(li):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: .285714em;
    margin-bottom: .285714em;
  }

  .tw\\:prose-sm :where(ol > li):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose-sm :where(ul > li):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-start: .428571em;
  }

  .tw\\:prose-sm :where(.tw\\:prose-sm > ul > li p):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: .571429em;
    margin-bottom: .571429em;
  }

  .tw\\:prose-sm :where(.tw\\:prose-sm > ul > li > p:first-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.14286em;
  }

  .tw\\:prose-sm :where(.tw\\:prose-sm > ul > li > p:last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-bottom: 1.14286em;
  }

  .tw\\:prose-sm :where(.tw\\:prose-sm > ol > li > p:first-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.14286em;
  }

  .tw\\:prose-sm :where(.tw\\:prose-sm > ol > li > p:last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-bottom: 1.14286em;
  }

  .tw\\:prose-sm :where(ul ul, ul ol, ol ul, ol ol):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: .571429em;
    margin-bottom: .571429em;
  }

  .tw\\:prose-sm :where(dl):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.14286em;
    margin-bottom: 1.14286em;
  }

  .tw\\:prose-sm :where(dt):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.14286em;
  }

  .tw\\:prose-sm :where(dd):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: .285714em;
    padding-inline-start: 1.57143em;
  }

  .tw\\:prose-sm :where(hr):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 2.85714em;
    margin-bottom: 2.85714em;
  }

  .tw\\:prose-sm :where(hr + *):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose-sm :where(h2 + *):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose-sm :where(h3 + *):not(:where([class~="not-prose"], [class~="not-prose"] *)), .tw\\:prose-sm :where(h4 + *):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 0;
  }

  .tw\\:prose-sm :where(table):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    font-size: .857143em;
    line-height: 1.5;
  }

  .tw\\:prose-sm :where(thead th):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-end: 1em;
    padding-bottom: .666667em;
    padding-inline-start: 1em;
  }

  .tw\\:prose-sm :where(thead th:first-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-start: 0;
  }

  .tw\\:prose-sm :where(thead th:last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-end: 0;
  }

  .tw\\:prose-sm :where(tbody td, tfoot td):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-top: .666667em;
    padding-inline-end: 1em;
    padding-bottom: .666667em;
    padding-inline-start: 1em;
  }

  .tw\\:prose-sm :where(tbody td:first-child, tfoot td:first-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-start: 0;
  }

  .tw\\:prose-sm :where(tbody td:last-child, tfoot td:last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    padding-inline-end: 0;
  }

  .tw\\:prose-sm :where(figure):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 1.71429em;
    margin-bottom: 1.71429em;
  }

  .tw\\:prose-sm :where(figure > *):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 0;
    margin-bottom: 0;
  }

  .tw\\:prose-sm :where(figcaption):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: .666667em;
    font-size: .857143em;
    line-height: 1.33333;
  }

  .tw\\:prose-sm :where(.tw\\:prose-sm > :first-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-top: 0;
  }

  .tw\\:prose-sm :where(.tw\\:prose-sm > :last-child):not(:where([class~="not-prose"], [class~="not-prose"] *)) {
    margin-bottom: 0;
  }

  .tw\\:-mt-4 {
    margin-top: calc(calc(var(--spacing)) * -4);
  }

  .tw\\:mt-0\\.5 {
    margin-top: calc(calc(var(--spacing)) * .5);
  }

  .tw\\:mt-1 {
    margin-top: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:mt-2 {
    margin-top: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:mt-3 {
    margin-top: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:mt-4 {
    margin-top: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:mt-6 {
    margin-top: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:mt-auto {
    margin-top: auto;
  }

  .tw\\:mr-1 {
    margin-right: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:mr-2 {
    margin-right: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:mr-3 {
    margin-right: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:-mb-4 {
    margin-bottom: calc(calc(var(--spacing)) * -4);
  }

  .tw\\:mb-1 {
    margin-bottom: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:mb-2 {
    margin-bottom: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:mb-3 {
    margin-bottom: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:mb-4 {
    margin-bottom: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:ml-1 {
    margin-left: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:ml-2 {
    margin-left: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:ml-4 {
    margin-left: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:ml-auto {
    margin-left: auto;
  }

  .tw\\:box-border {
    box-sizing: border-box;
  }

  .tw\\:line-clamp-3 {
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    display: -webkit-box;
    overflow: hidden;
  }

  .tw\\:no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }

  .tw\\:no-scrollbar::-webkit-scrollbar {
    display: none;
  }

  .tw\\:block {
    display: block;
  }

  .tw\\:flex {
    display: flex;
  }

  .tw\\:grid {
    display: grid;
  }

  .tw\\:hidden {
    display: none;
  }

  .tw\\:inline-block {
    display: inline-block;
  }

  .tw\\:inline-flex {
    display: inline-flex;
  }

  .tw\\:inline-grid {
    display: inline-grid;
  }

  .tw\\:field-sizing-content {
    field-sizing: content;
  }

  .tw\\:aspect-square {
    aspect-ratio: 1;
  }

  .tw\\:size-2 {
    width: calc(calc(var(--spacing)) * 2);
    height: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:size-2\\.5 {
    width: calc(calc(var(--spacing)) * 2.5);
    height: calc(calc(var(--spacing)) * 2.5);
  }

  .tw\\:size-3 {
    width: calc(calc(var(--spacing)) * 3);
    height: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:size-3\\.5 {
    width: calc(calc(var(--spacing)) * 3.5);
    height: calc(calc(var(--spacing)) * 3.5);
  }

  .tw\\:size-4 {
    width: calc(calc(var(--spacing)) * 4);
    height: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:size-5 {
    width: calc(calc(var(--spacing)) * 5);
    height: calc(calc(var(--spacing)) * 5);
  }

  .tw\\:size-6 {
    width: calc(calc(var(--spacing)) * 6);
    height: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:size-7 {
    width: calc(calc(var(--spacing)) * 7);
    height: calc(calc(var(--spacing)) * 7);
  }

  .tw\\:size-8 {
    width: calc(calc(var(--spacing)) * 8);
    height: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:size-9 {
    width: calc(calc(var(--spacing)) * 9);
    height: calc(calc(var(--spacing)) * 9);
  }

  .tw\\:size-10 {
    width: calc(calc(var(--spacing)) * 10);
    height: calc(calc(var(--spacing)) * 10);
  }

  .tw\\:size-full {
    width: 100%;
    height: 100%;
  }

  .tw\\:h-1 {
    height: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:h-2 {
    height: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:h-3 {
    height: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:h-3\\.5 {
    height: calc(calc(var(--spacing)) * 3.5);
  }

  .tw\\:h-4 {
    height: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:h-5 {
    height: calc(calc(var(--spacing)) * 5);
  }

  .tw\\:h-6 {
    height: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:h-7 {
    height: calc(calc(var(--spacing)) * 7);
  }

  .tw\\:h-8 {
    height: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:h-8\\! {
    height: calc(calc(var(--spacing)) * 8) !important;
  }

  .tw\\:h-8\\.5 {
    height: calc(calc(var(--spacing)) * 8.5);
  }

  .tw\\:h-9 {
    height: calc(calc(var(--spacing)) * 9);
  }

  .tw\\:h-10 {
    height: calc(calc(var(--spacing)) * 10);
  }

  .tw\\:h-12 {
    height: calc(calc(var(--spacing)) * 12);
  }

  .tw\\:h-14 {
    height: calc(calc(var(--spacing)) * 14);
  }

  .tw\\:h-20 {
    height: calc(calc(var(--spacing)) * 20);
  }

  .tw\\:h-24 {
    height: calc(calc(var(--spacing)) * 24);
  }

  .tw\\:h-32 {
    height: calc(calc(var(--spacing)) * 32);
  }

  .tw\\:h-40 {
    height: calc(calc(var(--spacing)) * 40);
  }

  .tw\\:h-64 {
    height: calc(calc(var(--spacing)) * 64);
  }

  .tw\\:h-80 {
    height: calc(calc(var(--spacing)) * 80);
  }

  .tw\\:h-96 {
    height: calc(calc(var(--spacing)) * 96);
  }

  .tw\\:h-\\[5px\\] {
    height: 5px;
  }

  .tw\\:h-\\[260px\\] {
    height: 260px;
  }

  .tw\\:h-\\[300px\\] {
    height: 300px;
  }

  .tw\\:h-\\[400px\\] {
    height: 400px;
  }

  .tw\\:h-\\[600px\\] {
    height: 600px;
  }

  .tw\\:h-\\[calc\\(100\\%-1px\\)\\] {
    height: calc(100% - 1px);
  }

  .tw\\:h-\\[calc\\(100\\%-2px\\)\\] {
    height: calc(100% - 2px);
  }

  .tw\\:h-auto {
    height: auto;
  }

  .tw\\:h-full {
    height: 100%;
  }

  .tw\\:h-px {
    height: 1px;
  }

  .tw\\:h-screen {
    height: 100vh;
  }

  .tw\\:h-svh {
    height: 100svh;
  }

  .tw\\:max-h-\\(--radix-context-menu-content-available-height\\) {
    max-height: var(--radix-context-menu-content-available-height);
  }

  .tw\\:max-h-\\(--radix-dropdown-menu-content-available-height\\) {
    max-height: var(--radix-dropdown-menu-content-available-height);
  }

  .tw\\:max-h-\\(--radix-popover-content-available-height\\) {
    max-height: var(--radix-popover-content-available-height);
  }

  .tw\\:max-h-\\(--radix-select-content-available-height\\) {
    max-height: var(--radix-select-content-available-height);
  }

  .tw\\:max-h-4 {
    max-height: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:max-h-10 {
    max-height: calc(calc(var(--spacing)) * 10);
  }

  .tw\\:max-h-72 {
    max-height: calc(calc(var(--spacing)) * 72);
  }

  .tw\\:max-h-80 {
    max-height: calc(calc(var(--spacing)) * 80);
  }

  .tw\\:max-h-\\[96\\%\\] {
    max-height: 96%;
  }

  .tw\\:max-h-\\[300px\\] {
    max-height: 300px;
  }

  .tw\\:min-h-0 {
    min-height: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:min-h-11 {
    min-height: calc(calc(var(--spacing)) * 11);
  }

  .tw\\:min-h-16 {
    min-height: calc(calc(var(--spacing)) * 16);
  }

  .tw\\:min-h-\\[200px\\] {
    min-height: 200px;
  }

  .tw\\:min-h-full {
    min-height: 100%;
  }

  .tw\\:min-h-svh {
    min-height: 100svh;
  }

  .tw\\:w-\\(--radix-dropdown-menu-trigger-width\\) {
    width: var(--radix-dropdown-menu-trigger-width);
  }

  .tw\\:w-\\(--sidebar-width\\) {
    width: var(--sidebar-width);
  }

  .tw\\:w-1 {
    width: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:w-1\\/2 {
    width: 50%;
  }

  .tw\\:w-1\\/4 {
    width: 25%;
  }

  .tw\\:w-1\\/6 {
    width: 16.6667%;
  }

  .tw\\:w-2 {
    width: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:w-3 {
    width: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:w-3\\.5 {
    width: calc(calc(var(--spacing)) * 3.5);
  }

  .tw\\:w-3\\/4 {
    width: 75%;
  }

  .tw\\:w-4 {
    width: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:w-4\\/5 {
    width: 80%;
  }

  .tw\\:w-4\\/6 {
    width: 66.6667%;
  }

  .tw\\:w-5 {
    width: calc(calc(var(--spacing)) * 5);
  }

  .tw\\:w-5\\/6 {
    width: 83.3333%;
  }

  .tw\\:w-6 {
    width: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:w-7 {
    width: calc(calc(var(--spacing)) * 7);
  }

  .tw\\:w-8 {
    width: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:w-9 {
    width: calc(calc(var(--spacing)) * 9);
  }

  .tw\\:w-9\\/12 {
    width: 75%;
  }

  .tw\\:w-10 {
    width: calc(calc(var(--spacing)) * 10);
  }

  .tw\\:w-12 {
    width: calc(calc(var(--spacing)) * 12);
  }

  .tw\\:w-14 {
    width: calc(calc(var(--spacing)) * 14);
  }

  .tw\\:w-20 {
    width: calc(calc(var(--spacing)) * 20);
  }

  .tw\\:w-24 {
    width: calc(calc(var(--spacing)) * 24);
  }

  .tw\\:w-32 {
    width: calc(calc(var(--spacing)) * 32);
  }

  .tw\\:w-40 {
    width: calc(calc(var(--spacing)) * 40);
  }

  .tw\\:w-48 {
    width: calc(calc(var(--spacing)) * 48);
  }

  .tw\\:w-56 {
    width: calc(calc(var(--spacing)) * 56);
  }

  .tw\\:w-60 {
    width: calc(calc(var(--spacing)) * 60);
  }

  .tw\\:w-64 {
    width: calc(calc(var(--spacing)) * 64);
  }

  .tw\\:w-72 {
    width: calc(calc(var(--spacing)) * 72);
  }

  .tw\\:w-80 {
    width: calc(calc(var(--spacing)) * 80);
  }

  .tw\\:w-96 {
    width: calc(calc(var(--spacing)) * 96);
  }

  .tw\\:w-\\[1px\\] {
    width: 1px;
  }

  .tw\\:w-\\[5px\\] {
    width: 5px;
  }

  .tw\\:w-\\[70px\\] {
    width: 70px;
  }

  .tw\\:w-\\[100px\\] {
    width: 100px;
  }

  .tw\\:w-\\[116px\\] {
    width: 116px;
  }

  .tw\\:w-\\[124px\\] {
    width: 124px;
  }

  .tw\\:w-\\[150px\\] {
    width: 150px;
  }

  .tw\\:w-\\[180px\\] {
    width: 180px;
  }

  .tw\\:w-\\[200px\\] {
    width: 200px;
  }

  .tw\\:w-\\[250px\\] {
    width: 250px;
  }

  .tw\\:w-\\[260px\\] {
    width: 260px;
  }

  .tw\\:w-\\[270px\\] {
    width: 270px;
  }

  .tw\\:w-\\[280px\\] {
    width: 280px;
  }

  .tw\\:w-\\[300px\\] {
    width: 300px;
  }

  .tw\\:w-\\[320px\\] {
    width: 320px;
  }

  .tw\\:w-\\[350px\\] {
    width: 350px;
  }

  .tw\\:w-\\[380px\\] {
    width: 380px;
  }

  .tw\\:w-\\[400px\\] {
    width: 400px;
  }

  .tw\\:w-\\[420px\\] {
    width: 420px;
  }

  .tw\\:w-\\[500px\\] {
    width: 500px;
  }

  .tw\\:w-\\[560px\\] {
    width: 560px;
  }

  .tw\\:w-\\[600px\\] {
    width: 600px;
  }

  .tw\\:w-\\[700px\\] {
    width: 700px;
  }

  .tw\\:w-\\[calc\\(100\\%-2px\\)\\] {
    width: calc(100% - 2px);
  }

  .tw\\:w-\\[var\\(--radix-dropdown-menu-trigger-width\\)\\] {
    width: var(--radix-dropdown-menu-trigger-width);
  }

  .tw\\:w-auto {
    width: auto;
  }

  .tw\\:w-fit {
    width: fit-content;
  }

  .tw\\:w-full {
    width: 100%;
  }

  .tw\\:w-max {
    width: max-content;
  }

  .tw\\:w-px {
    width: 1px;
  }

  .tw\\:max-w-\\(--skeleton-width\\) {
    max-width: var(--skeleton-width);
  }

  .tw\\:max-w-0 {
    max-width: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:max-w-2xl {
    max-width: var(--tw-container-2xl);
  }

  .tw\\:max-w-3xl {
    max-width: var(--tw-container-3xl);
  }

  .tw\\:max-w-4 {
    max-width: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:max-w-4xl {
    max-width: var(--tw-container-4xl);
  }

  .tw\\:max-w-6xl {
    max-width: var(--tw-container-6xl);
  }

  .tw\\:max-w-40 {
    max-width: calc(calc(var(--spacing)) * 40);
  }

  .tw\\:max-w-48 {
    max-width: calc(calc(var(--spacing)) * 48);
  }

  .tw\\:max-w-64 {
    max-width: calc(calc(var(--spacing)) * 64);
  }

  .tw\\:max-w-96 {
    max-width: calc(calc(var(--spacing)) * 96);
  }

  .tw\\:max-w-\\[200px\\] {
    max-width: 200px;
  }

  .tw\\:max-w-\\[220px\\] {
    max-width: 220px;
  }

  .tw\\:max-w-\\[600px\\] {
    max-width: 600px;
  }

  .tw\\:max-w-\\[calc\\(100\\%-2rem\\)\\] {
    max-width: calc(100% - 2rem);
  }

  .tw\\:max-w-\\[calc\\(100vw-2rem\\)\\] {
    max-width: calc(100vw - 2rem);
  }

  .tw\\:max-w-fit {
    max-width: fit-content;
  }

  .tw\\:max-w-full {
    max-width: 100%;
  }

  .tw\\:max-w-lg {
    max-width: var(--tw-container-lg);
  }

  .tw\\:max-w-md {
    max-width: var(--tw-container-md);
  }

  .tw\\:max-w-none {
    max-width: none;
  }

  .tw\\:max-w-sm {
    max-width: var(--tw-container-sm);
  }

  .tw\\:max-w-xs {
    max-width: var(--tw-container-xs);
  }

  .tw\\:min-w-0 {
    min-width: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:min-w-4 {
    min-width: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:min-w-5 {
    min-width: calc(calc(var(--spacing)) * 5);
  }

  .tw\\:min-w-7 {
    min-width: calc(calc(var(--spacing)) * 7);
  }

  .tw\\:min-w-8 {
    min-width: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:min-w-9 {
    min-width: calc(calc(var(--spacing)) * 9);
  }

  .tw\\:min-w-16 {
    min-width: calc(calc(var(--spacing)) * 16);
  }

  .tw\\:min-w-32 {
    min-width: calc(calc(var(--spacing)) * 32);
  }

  .tw\\:min-w-36 {
    min-width: calc(calc(var(--spacing)) * 36);
  }

  .tw\\:min-w-80 {
    min-width: calc(calc(var(--spacing)) * 80);
  }

  .tw\\:min-w-\\[12rem\\] {
    min-width: 12rem;
  }

  .tw\\:min-w-\\[26px\\] {
    min-width: 26px;
  }

  .tw\\:min-w-\\[96px\\] {
    min-width: 96px;
  }

  .tw\\:min-w-\\[140px\\] {
    min-width: 140px;
  }

  .tw\\:min-w-\\[215px\\] {
    min-width: 215px;
  }

  .tw\\:min-w-\\[500px\\] {
    min-width: 500px;
  }

  .tw\\:min-w-min {
    min-width: min-content;
  }

  .tw\\:flex-1 {
    flex: 1;
  }

  .tw\\:shrink {
    flex-shrink: 1;
  }

  .tw\\:shrink\\! {
    flex-shrink: 1 !important;
  }

  .tw\\:shrink-0 {
    flex-shrink: 0;
  }

  .tw\\:shrink-\\[9999\\] {
    flex-shrink: 9999;
  }

  .tw\\:flex-grow, .tw\\:grow, .tw\\:grow-\\[1\\] {
    flex-grow: 1;
  }

  .tw\\:grow-\\[10\\] {
    flex-grow: 10;
  }

  .tw\\:basis-0 {
    flex-basis: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:table-fixed {
    table-layout: fixed;
  }

  .tw\\:caption-bottom {
    caption-side: bottom;
  }

  .tw\\:border-collapse {
    border-collapse: collapse;
  }

  .tw\\:origin-\\(--radix-context-menu-content-transform-origin\\) {
    transform-origin: var(--radix-context-menu-content-transform-origin);
  }

  .tw\\:origin-\\(--radix-dropdown-menu-content-transform-origin\\) {
    transform-origin: var(--radix-dropdown-menu-content-transform-origin);
  }

  .tw\\:origin-\\(--radix-menubar-content-transform-origin\\) {
    transform-origin: var(--radix-menubar-content-transform-origin);
  }

  .tw\\:origin-\\(--radix-popover-content-transform-origin\\) {
    transform-origin: var(--radix-popover-content-transform-origin);
  }

  .tw\\:origin-\\(--radix-select-content-transform-origin\\) {
    transform-origin: var(--radix-select-content-transform-origin);
  }

  .tw\\:origin-\\(--radix-tooltip-content-transform-origin\\) {
    transform-origin: var(--radix-tooltip-content-transform-origin);
  }

  .tw\\:-translate-x-1\\/2 {
    --tw-translate-x: calc(calc(1 / 2 * 100%) * -1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:-translate-x-px {
    --tw-translate-x: -1px;
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:translate-x-px {
    --tw-translate-x: 1px;
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:-translate-y-1\\/2 {
    --tw-translate-y: calc(calc(1 / 2 * 100%) * -1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:translate-y-0 {
    --tw-translate-y: calc(calc(var(--spacing)) * 0);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:translate-y-\\[calc\\(-50\\%-1px\\)\\] {
    --tw-translate-y: calc(-50% - 1px);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:translate-y-px {
    --tw-translate-y: 1px;
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:rotate-45 {
    rotate: 45deg;
  }

  .tw\\:rotate-180 {
    rotate: 180deg;
  }

  .tw\\:transform {
    transform: var(--tw-rotate-x, ) var(--tw-rotate-y, ) var(--tw-rotate-z, ) var(--tw-skew-x, ) var(--tw-skew-y, );
  }

  .tw\\:animate-none\\! {
    animation: none !important;
  }

  .tw\\:animate-pulse {
    animation: var(--tw-animate-pulse);
  }

  .tw\\:animate-spin {
    animation: var(--tw-animate-spin);
  }

  .tw\\:cursor-default {
    cursor: default;
  }

  .tw\\:cursor-ew-resize {
    cursor: ew-resize;
  }

  .tw\\:cursor-not-allowed {
    cursor: not-allowed;
  }

  .tw\\:cursor-pointer {
    cursor: pointer;
  }

  .tw\\:cursor-text {
    cursor: text;
  }

  .tw\\:touch-none {
    touch-action: none;
  }

  .tw\\:resize {
    resize: both;
  }

  .tw\\:resize-none {
    resize: none;
  }

  .tw\\:scroll-m-20 {
    scroll-margin: calc(calc(var(--spacing)) * 20);
  }

  .tw\\:scroll-my-1 {
    scroll-margin-block: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:scroll-py-1 {
    scroll-padding-block: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:list-inside {
    list-style-position: inside;
  }

  .tw\\:list-outside {
    list-style-position: outside;
  }

  .tw\\:\\!list-\\[lower-alpha\\] {
    list-style-type: lower-alpha !important;
  }

  .tw\\:\\!list-\\[lower-roman\\] {
    list-style-type: lower-roman !important;
  }

  .tw\\:\\!list-\\[upper-alpha\\] {
    list-style-type: upper-alpha !important;
  }

  .tw\\:\\!list-\\[upper-roman\\] {
    list-style-type: upper-roman !important;
  }

  .tw\\:\\!list-decimal {
    list-style-type: decimal !important;
  }

  .tw\\:\\!list-disc {
    list-style-type: disc !important;
  }

  .tw\\:list-decimal {
    list-style-type: decimal;
  }

  .tw\\:list-disc {
    list-style-type: disc;
  }

  .tw\\:list-none {
    list-style-type: none;
  }

  .tw\\:grid-flow-col {
    grid-auto-flow: column;
  }

  .tw\\:grid-flow-row {
    grid-auto-flow: row;
  }

  .tw\\:auto-rows-min {
    grid-auto-rows: min-content;
  }

  .tw\\:grid-cols-1 {
    grid-template-columns: repeat(1, minmax(0, 1fr));
  }

  .tw\\:grid-cols-2 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .tw\\:grid-cols-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .tw\\:grid-cols-4 {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .tw\\:grid-cols-\\[25\\%_25\\%_50\\%\\] {
    grid-template-columns: 25% 25% 50%;
  }

  .tw\\:grid-cols-\\[25\\%_50\\%_25\\%\\] {
    grid-template-columns: 25% 50% 25%;
  }

  .tw\\:grid-cols-\\[auto_auto_auto_auto\\] {
    grid-template-columns: auto auto auto auto;
  }

  .tw\\:grid-cols-\\[min-content_1fr\\] {
    grid-template-columns: min-content 1fr;
  }

  .tw\\:grid-cols-subgrid {
    grid-template-columns: subgrid;
  }

  .tw\\:flex-col {
    flex-direction: column;
  }

  .tw\\:flex-col-reverse {
    flex-direction: column-reverse;
  }

  .tw\\:flex-row {
    flex-direction: row;
  }

  .tw\\:flex-row-reverse {
    flex-direction: row-reverse;
  }

  .tw\\:flex-nowrap {
    flex-wrap: nowrap;
  }

  .tw\\:flex-wrap {
    flex-wrap: wrap;
  }

  .tw\\:place-content-center {
    place-content: center;
  }

  .tw\\:content-center {
    align-content: center;
  }

  .tw\\:items-baseline {
    align-items: baseline;
  }

  .tw\\:items-center {
    align-items: center;
  }

  .tw\\:items-end {
    align-items: flex-end;
  }

  .tw\\:items-start {
    align-items: flex-start;
  }

  .tw\\:items-stretch {
    align-items: stretch;
  }

  .tw\\:justify-between {
    justify-content: space-between;
  }

  .tw\\:justify-center {
    justify-content: center;
  }

  .tw\\:justify-end {
    justify-content: flex-end;
  }

  .tw\\:justify-start {
    justify-content: flex-start;
  }

  .tw\\:gap-0 {
    gap: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:gap-0\\.5 {
    gap: calc(calc(var(--spacing)) * .5);
  }

  .tw\\:gap-1 {
    gap: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:gap-1\\.5 {
    gap: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:gap-2 {
    gap: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:gap-2\\.5 {
    gap: calc(calc(var(--spacing)) * 2.5);
  }

  .tw\\:gap-3 {
    gap: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:gap-4 {
    gap: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:gap-5 {
    gap: calc(calc(var(--spacing)) * 5);
  }

  .tw\\:gap-6 {
    gap: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:gap-8 {
    gap: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:gap-16 {
    gap: calc(calc(var(--spacing)) * 16);
  }

  .tw\\:gap-\\[--spacing\\(var\\(--gap\\)\\)\\] {
    gap: calc(calc(var(--spacing)) * var(--gap));
  }

  .tw\\:gap-\\[12px\\] {
    gap: 12px;
  }

  :where(.tw\\:space-y-1 > :not(:last-child)) {
    --tw-space-y-reverse: 0;
    margin-block-start: calc(calc(calc(var(--spacing)) * 1) * var(--tw-space-y-reverse));
    margin-block-end: calc(calc(calc(var(--spacing)) * 1) * calc(1 - var(--tw-space-y-reverse)));
  }

  :where(.tw\\:space-y-1\\.5 > :not(:last-child)) {
    --tw-space-y-reverse: 0;
    margin-block-start: calc(calc(calc(var(--spacing)) * 1.5) * var(--tw-space-y-reverse));
    margin-block-end: calc(calc(calc(var(--spacing)) * 1.5) * calc(1 - var(--tw-space-y-reverse)));
  }

  :where(.tw\\:space-y-2 > :not(:last-child)) {
    --tw-space-y-reverse: 0;
    margin-block-start: calc(calc(calc(var(--spacing)) * 2) * var(--tw-space-y-reverse));
    margin-block-end: calc(calc(calc(var(--spacing)) * 2) * calc(1 - var(--tw-space-y-reverse)));
  }

  :where(.tw\\:space-y-3 > :not(:last-child)) {
    --tw-space-y-reverse: 0;
    margin-block-start: calc(calc(calc(var(--spacing)) * 3) * var(--tw-space-y-reverse));
    margin-block-end: calc(calc(calc(var(--spacing)) * 3) * calc(1 - var(--tw-space-y-reverse)));
  }

  :where(.tw\\:space-y-4 > :not(:last-child)) {
    --tw-space-y-reverse: 0;
    margin-block-start: calc(calc(calc(var(--spacing)) * 4) * var(--tw-space-y-reverse));
    margin-block-end: calc(calc(calc(var(--spacing)) * 4) * calc(1 - var(--tw-space-y-reverse)));
  }

  :where(.tw\\:space-y-6 > :not(:last-child)) {
    --tw-space-y-reverse: 0;
    margin-block-start: calc(calc(calc(var(--spacing)) * 6) * var(--tw-space-y-reverse));
    margin-block-end: calc(calc(calc(var(--spacing)) * 6) * calc(1 - var(--tw-space-y-reverse)));
  }

  :where(.tw\\:space-y-8 > :not(:last-child)) {
    --tw-space-y-reverse: 0;
    margin-block-start: calc(calc(calc(var(--spacing)) * 8) * var(--tw-space-y-reverse));
    margin-block-end: calc(calc(calc(var(--spacing)) * 8) * calc(1 - var(--tw-space-y-reverse)));
  }

  .tw\\:gap-x-1 {
    column-gap: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:gap-x-2 {
    column-gap: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:gap-x-3 {
    column-gap: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:gap-x-4 {
    column-gap: calc(calc(var(--spacing)) * 4);
  }

  :where(.tw\\:-space-x-2 > :not(:last-child)) {
    --tw-space-x-reverse: 0;
    margin-inline-start: calc(calc(calc(var(--spacing)) * -2) * var(--tw-space-x-reverse));
    margin-inline-end: calc(calc(calc(var(--spacing)) * -2) * calc(1 - var(--tw-space-x-reverse)));
  }

  :where(.tw\\:space-x-2 > :not(:last-child)) {
    --tw-space-x-reverse: 0;
    margin-inline-start: calc(calc(calc(var(--spacing)) * 2) * var(--tw-space-x-reverse));
    margin-inline-end: calc(calc(calc(var(--spacing)) * 2) * calc(1 - var(--tw-space-x-reverse)));
  }

  :where(.tw\\:space-x-3 > :not(:last-child)) {
    --tw-space-x-reverse: 0;
    margin-inline-start: calc(calc(calc(var(--spacing)) * 3) * var(--tw-space-x-reverse));
    margin-inline-end: calc(calc(calc(var(--spacing)) * 3) * calc(1 - var(--tw-space-x-reverse)));
  }

  :where(.tw\\:space-x-4 > :not(:last-child)) {
    --tw-space-x-reverse: 0;
    margin-inline-start: calc(calc(calc(var(--spacing)) * 4) * var(--tw-space-x-reverse));
    margin-inline-end: calc(calc(calc(var(--spacing)) * 4) * calc(1 - var(--tw-space-x-reverse)));
  }

  :where(.tw\\:space-x-6 > :not(:last-child)) {
    --tw-space-x-reverse: 0;
    margin-inline-start: calc(calc(calc(var(--spacing)) * 6) * var(--tw-space-x-reverse));
    margin-inline-end: calc(calc(calc(var(--spacing)) * 6) * calc(1 - var(--tw-space-x-reverse)));
  }

  .tw\\:gap-y-1 {
    row-gap: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:gap-y-2 {
    row-gap: calc(calc(var(--spacing)) * 2);
  }

  :where(.tw\\:divide-x > :not(:last-child)) {
    --tw-divide-x-reverse: 0;
    border-inline-style: var(--tw-border-style);
    border-inline-start-width: calc(1px * var(--tw-divide-x-reverse));
    border-inline-end-width: calc(1px * calc(1 - var(--tw-divide-x-reverse)));
  }

  :where(.tw\\:divide-y > :not(:last-child)) {
    --tw-divide-y-reverse: 0;
    border-bottom-style: var(--tw-border-style);
    border-top-style: var(--tw-border-style);
    border-top-width: calc(1px * var(--tw-divide-y-reverse));
    border-bottom-width: calc(1px * calc(1 - var(--tw-divide-y-reverse)));
  }

  .tw\\:self-start {
    align-self: flex-start;
  }

  .tw\\:self-stretch {
    align-self: stretch;
  }

  .tw\\:justify-self-end {
    justify-self: flex-end;
  }

  .tw\\:truncate {
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
  }

  .tw\\:overflow-auto {
    overflow: auto;
  }

  .tw\\:overflow-clip {
    overflow: clip;
  }

  .tw\\:overflow-hidden {
    overflow: hidden;
  }

  .tw\\:overflow-scroll {
    overflow: scroll;
  }

  .tw\\:overflow-visible {
    overflow: visible;
  }

  .tw\\:overflow-x-auto {
    overflow-x: auto;
  }

  .tw\\:overflow-x-hidden {
    overflow-x: hidden;
  }

  .tw\\:overflow-y-auto {
    overflow-y: auto;
  }

  .tw\\:overflow-y-hidden {
    overflow-y: hidden;
  }

  .tw\\:rounded {
    border-radius: .25rem;
  }

  .tw\\:rounded-2xl {
    border-radius: calc(var(--radius) * 1.8);
  }

  .tw\\:rounded-4xl {
    border-radius: calc(var(--radius) * 2.6);
  }

  .tw\\:rounded-\\[4px\\] {
    border-radius: 4px;
  }

  .tw\\:rounded-\\[6px\\] {
    border-radius: 6px;
  }

  .tw\\:rounded-\\[calc\\(var\\(--radius\\)-3px\\)\\] {
    border-radius: calc(var(--radius) - 3px);
  }

  .tw\\:rounded-\\[min\\(var\\(--tw-radius-md\\)\\,10px\\)\\] {
    border-radius: min(var(--tw-radius-md), 10px);
  }

  .tw\\:rounded-\\[min\\(var\\(--tw-radius-md\\)\\,12px\\)\\] {
    border-radius: min(var(--tw-radius-md), 12px);
  }

  .tw\\:rounded-full {
    border-radius: 3.40282e38px;
  }

  .tw\\:rounded-lg {
    border-radius: var(--radius);
  }

  .tw\\:rounded-lg\\! {
    border-radius: var(--radius) !important;
  }

  .tw\\:rounded-md {
    border-radius: calc(var(--radius) * .8);
  }

  .tw\\:rounded-none {
    border-radius: 0;
  }

  .tw\\:rounded-sm {
    border-radius: calc(var(--radius) * .6);
  }

  .tw\\:rounded-xl {
    border-radius: calc(var(--radius) * 1.4);
  }

  .tw\\:rounded-xl\\! {
    border-radius: calc(var(--radius) * 1.4) !important;
  }

  .tw\\:rounded-xs {
    border-radius: var(--tw-radius-xs);
  }

  .tw\\:rounded-s-none {
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }

  .tw\\:rounded-e-none {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }

  .tw\\:rounded-t-xl {
    border-top-left-radius: calc(var(--radius) * 1.4);
    border-top-right-radius: calc(var(--radius) * 1.4);
  }

  .tw\\:rounded-l-lg {
    border-top-left-radius: var(--radius);
    border-bottom-left-radius: var(--radius);
  }

  .tw\\:rounded-r-xl {
    border-top-right-radius: calc(var(--radius) * 1.4);
    border-bottom-right-radius: calc(var(--radius) * 1.4);
  }

  .tw\\:rounded-b-xl {
    border-bottom-right-radius: calc(var(--radius) * 1.4);
    border-bottom-left-radius: calc(var(--radius) * 1.4);
  }

  .tw\\:border {
    border-style: var(--tw-border-style);
    border-width: 1px;
  }

  .tw\\:border-0 {
    border-style: var(--tw-border-style);
    border-width: 0;
  }

  .tw\\:border-2 {
    border-style: var(--tw-border-style);
    border-width: 2px;
  }

  .tw\\:border-s {
    border-inline-start-style: var(--tw-border-style);
    border-inline-start-width: 1px;
  }

  .tw\\:border-s-0 {
    border-inline-start-style: var(--tw-border-style);
    border-inline-start-width: 0;
  }

  .tw\\:border-s-2 {
    border-inline-start-style: var(--tw-border-style);
    border-inline-start-width: 2px;
  }

  .tw\\:border-s-4 {
    border-inline-start-style: var(--tw-border-style);
    border-inline-start-width: 4px;
  }

  .tw\\:border-e {
    border-inline-end-style: var(--tw-border-style);
    border-inline-end-width: 1px;
  }

  .tw\\:border-e-0 {
    border-inline-end-style: var(--tw-border-style);
    border-inline-end-width: 0;
  }

  .tw\\:border-t {
    border-top-style: var(--tw-border-style);
    border-top-width: 1px;
  }

  .tw\\:border-t-0 {
    border-top-style: var(--tw-border-style);
    border-top-width: 0;
  }

  .tw\\:border-b {
    border-bottom-style: var(--tw-border-style);
    border-bottom-width: 1px;
  }

  .tw\\:border-b-0 {
    border-bottom-style: var(--tw-border-style);
    border-bottom-width: 0;
  }

  .tw\\:border-l-2 {
    border-left-style: var(--tw-border-style);
    border-left-width: 2px;
  }

  .tw\\:border-l-4 {
    border-left-style: var(--tw-border-style);
    border-left-width: 4px;
  }

  .tw\\:border-dashed {
    --tw-border-style: dashed;
    border-style: dashed;
  }

  .tw\\:border-none {
    --tw-border-style: none;
    border-style: none;
  }

  .tw\\:border-solid {
    --tw-border-style: solid;
    border-style: solid;
  }

  .tw\\:border-black {
    border-color: var(--tw-color-black);
  }

  .tw\\:border-blue-400 {
    border-color: var(--tw-color-blue-400);
  }

  .tw\\:border-blue-500 {
    border-color: var(--tw-color-blue-500);
  }

  .tw\\:border-border, .tw\\:border-border\\/50 {
    border-color: var(--border);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:border-border\\/50 {
      border-color: color-mix(in oklab, var(--border) 50%, transparent);
    }
  }

  .tw\\:border-destructive {
    border-color: var(--destructive);
  }

  .tw\\:border-foreground {
    border-color: var(--foreground);
  }

  .tw\\:border-gray-300 {
    border-color: var(--tw-color-gray-300);
  }

  .tw\\:border-input, .tw\\:border-input\\/30 {
    border-color: var(--input);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:border-input\\/30 {
      border-color: color-mix(in oklab, var(--input) 30%, transparent);
    }
  }

  .tw\\:border-muted-foreground, .tw\\:border-muted-foreground\\/40 {
    border-color: var(--muted-foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:border-muted-foreground\\/40 {
      border-color: color-mix(in oklab, var(--muted-foreground) 40%, transparent);
    }
  }

  .tw\\:border-primary {
    border-color: var(--primary);
  }

  .tw\\:border-red-300 {
    border-color: var(--tw-color-red-300);
  }

  .tw\\:border-red-400 {
    border-color: var(--tw-color-red-400);
  }

  .tw\\:border-red-500 {
    border-color: var(--tw-color-red-500);
  }

  .tw\\:border-red-600 {
    border-color: var(--tw-color-red-600);
  }

  .tw\\:border-ring {
    border-color: var(--ring);
  }

  .tw\\:border-sidebar-border {
    border-color: var(--sidebar-border);
  }

  .tw\\:border-slate-300 {
    border-color: var(--tw-color-slate-300);
  }

  .tw\\:border-transparent {
    border-color: #0000;
  }

  .tw\\:border-yellow-400 {
    border-color: var(--tw-color-yellow-400);
  }

  .tw\\:border-yellow-500 {
    border-color: var(--tw-color-yellow-500);
  }

  .tw\\:border-s-amber-200 {
    border-inline-start-color: var(--tw-color-amber-200);
  }

  .tw\\:border-s-indigo-200 {
    border-inline-start-color: var(--tw-color-indigo-200);
  }

  .tw\\:border-s-purple-200 {
    border-inline-start-color: var(--tw-color-purple-200);
  }

  .tw\\:border-s-red-200 {
    border-inline-start-color: var(--tw-color-red-200);
  }

  .tw\\:\\!bg-destructive\\/50 {
    background-color: var(--destructive) !important;
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:\\!bg-destructive\\/50 {
      background-color: color-mix(in oklab, var(--destructive) 50%, transparent) !important;
    }
  }

  .tw\\:bg-\\[color-mix\\(in_oklab\\,var\\(--destructive\\)_10\\%\\,var\\(--background\\)\\)\\] {
    background-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-\\[color-mix\\(in_oklab\\,var\\(--destructive\\)_10\\%\\,var\\(--background\\)\\)\\] {
      background-color: color-mix(in oklab,var(--destructive) 10%,var(--background));
    }
  }

  .tw\\:bg-accent, .tw\\:bg-accent\\/50 {
    background-color: var(--accent);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-accent\\/50 {
      background-color: color-mix(in oklab, var(--accent) 50%, transparent);
    }
  }

  .tw\\:bg-amber-500, .tw\\:bg-amber-500\\/5 {
    background-color: var(--tw-color-amber-500);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-amber-500\\/5 {
      background-color: color-mix(in oklab, var(--tw-color-amber-500) 5%, transparent);
    }
  }

  .tw\\:bg-amber-500\\/15 {
    background-color: var(--tw-color-amber-500);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-amber-500\\/15 {
      background-color: color-mix(in oklab, var(--tw-color-amber-500) 15%, transparent);
    }
  }

  .tw\\:bg-background, .tw\\:bg-background\\/50 {
    background-color: var(--background);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-background\\/50 {
      background-color: color-mix(in oklab, var(--background) 50%, transparent);
    }
  }

  .tw\\:bg-black\\/10 {
    background-color: var(--tw-color-black);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-black\\/10 {
      background-color: color-mix(in oklab, var(--tw-color-black) 10%, transparent);
    }
  }

  .tw\\:bg-blue-50 {
    background-color: var(--tw-color-blue-50);
  }

  .tw\\:bg-blue-100 {
    background-color: var(--tw-color-blue-100);
  }

  .tw\\:bg-blue-400 {
    background-color: var(--tw-color-blue-400);
  }

  .tw\\:bg-blue-500 {
    background-color: var(--tw-color-blue-500);
  }

  .tw\\:bg-border {
    background-color: var(--border);
  }

  .tw\\:bg-card {
    background-color: var(--card);
  }

  .tw\\:bg-destructive\\/10 {
    background-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-destructive\\/10 {
      background-color: color-mix(in oklab, var(--destructive) 10%, transparent);
    }
  }

  .tw\\:bg-foreground {
    background-color: var(--foreground);
  }

  .tw\\:bg-gray-50 {
    background-color: var(--tw-color-gray-50);
  }

  .tw\\:bg-gray-100 {
    background-color: var(--tw-color-gray-100);
  }

  .tw\\:bg-gray-500 {
    background-color: var(--tw-color-gray-500);
  }

  .tw\\:bg-green-50 {
    background-color: var(--tw-color-green-50);
  }

  .tw\\:bg-green-100 {
    background-color: var(--tw-color-green-100);
  }

  .tw\\:bg-green-500 {
    background-color: var(--tw-color-green-500);
  }

  .tw\\:bg-input, .tw\\:bg-input\\/30 {
    background-color: var(--input);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-input\\/30 {
      background-color: color-mix(in oklab, var(--input) 30%, transparent);
    }
  }

  .tw\\:bg-muted, .tw\\:bg-muted\\/50 {
    background-color: var(--muted);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-muted\\/50 {
      background-color: color-mix(in oklab, var(--muted) 50%, transparent);
    }
  }

  .tw\\:bg-neutral-300 {
    background-color: var(--tw-color-neutral-300);
  }

  .tw\\:bg-orange-100 {
    background-color: var(--tw-color-orange-100);
  }

  .tw\\:bg-popover, .tw\\:bg-popover\\/70 {
    background-color: var(--popover);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-popover\\/70 {
      background-color: color-mix(in oklab, var(--popover) 70%, transparent);
    }
  }

  .tw\\:bg-primary {
    background-color: var(--primary);
  }

  .tw\\:bg-primary-foreground {
    background-color: var(--primary-foreground);
  }

  .tw\\:bg-primary\\/30 {
    background-color: var(--primary);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-primary\\/30 {
      background-color: color-mix(in oklab, var(--primary) 30%, transparent);
    }
  }

  .tw\\:bg-purple-50 {
    background-color: var(--tw-color-purple-50);
  }

  .tw\\:bg-red-100 {
    background-color: var(--tw-color-red-100);
  }

  .tw\\:bg-red-500 {
    background-color: var(--tw-color-red-500);
  }

  .tw\\:bg-rose-500, .tw\\:bg-rose-500\\/5 {
    background-color: var(--tw-color-rose-500);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-rose-500\\/5 {
      background-color: color-mix(in oklab, var(--tw-color-rose-500) 5%, transparent);
    }
  }

  .tw\\:bg-rose-500\\/15 {
    background-color: var(--tw-color-rose-500);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-rose-500\\/15 {
      background-color: color-mix(in oklab, var(--tw-color-rose-500) 15%, transparent);
    }
  }

  .tw\\:bg-secondary {
    background-color: var(--secondary);
  }

  .tw\\:bg-sidebar {
    background-color: var(--sidebar);
  }

  .tw\\:bg-sidebar-accent {
    background-color: var(--sidebar-accent);
  }

  .tw\\:bg-sidebar-border {
    background-color: var(--sidebar-border);
  }

  .tw\\:bg-sky-500, .tw\\:bg-sky-500\\/5 {
    background-color: var(--tw-color-sky-500);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-sky-500\\/5 {
      background-color: color-mix(in oklab, var(--tw-color-sky-500) 5%, transparent);
    }
  }

  .tw\\:bg-sky-500\\/15 {
    background-color: var(--tw-color-sky-500);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-sky-500\\/15 {
      background-color: color-mix(in oklab, var(--tw-color-sky-500) 15%, transparent);
    }
  }

  .tw\\:bg-teal-500, .tw\\:bg-teal-500\\/5 {
    background-color: var(--tw-color-teal-500);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-teal-500\\/5 {
      background-color: color-mix(in oklab, var(--tw-color-teal-500) 5%, transparent);
    }
  }

  .tw\\:bg-teal-500\\/15 {
    background-color: var(--tw-color-teal-500);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-teal-500\\/15 {
      background-color: color-mix(in oklab, var(--tw-color-teal-500) 15%, transparent);
    }
  }

  .tw\\:bg-transparent {
    background-color: #0000;
  }

  .tw\\:bg-warning\\/15 {
    background-color: var(--warning);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:bg-warning\\/15 {
      background-color: color-mix(in oklab, var(--warning) 15%, transparent);
    }
  }

  .tw\\:bg-white {
    background-color: var(--tw-color-white);
  }

  .tw\\:bg-yellow-50 {
    background-color: var(--tw-color-yellow-50);
  }

  .tw\\:bg-yellow-100 {
    background-color: var(--tw-color-yellow-100);
  }

  .tw\\:bg-yellow-500 {
    background-color: var(--tw-color-yellow-500);
  }

  .tw\\:bg-zinc-400 {
    background-color: var(--tw-color-zinc-400);
  }

  .tw\\:bg-gradient-to-t {
    --tw-gradient-position: to top in oklab;
    background-image: linear-gradient(var(--tw-gradient-stops));
  }

  .tw\\:from-popover {
    --tw-gradient-from: var(--popover);
    --tw-gradient-stops: var(--tw-gradient-via-stops, var(--tw-gradient-position), var(--tw-gradient-from) var(--tw-gradient-from-position), var(--tw-gradient-to) var(--tw-gradient-to-position));
  }

  .tw\\:to-transparent {
    --tw-gradient-to: transparent;
    --tw-gradient-stops: var(--tw-gradient-via-stops, var(--tw-gradient-position), var(--tw-gradient-from) var(--tw-gradient-from-position), var(--tw-gradient-to) var(--tw-gradient-to-position));
  }

  .tw\\:bg-clip-padding {
    background-clip: padding-box;
  }

  .tw\\:fill-\\[color-mix\\(in_oklab\\,var\\(--destructive\\)_10\\%\\,var\\(--background\\)\\)\\] {
    fill: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:fill-\\[color-mix\\(in_oklab\\,var\\(--destructive\\)_10\\%\\,var\\(--background\\)\\)\\] {
      fill: color-mix(in oklab,var(--destructive) 10%,var(--background));
    }
  }

  .tw\\:fill-foreground {
    fill: var(--foreground);
  }

  .tw\\:fill-yellow-400, .tw\\:fill-yellow-400\\/50 {
    fill: var(--tw-color-yellow-400);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:fill-yellow-400\\/50 {
      fill: color-mix(in oklab, var(--tw-color-yellow-400) 50%, transparent);
    }
  }

  .tw\\:object-cover {
    object-fit: cover;
  }

  .tw\\:\\!p-4 {
    padding: calc(calc(var(--spacing)) * 4) !important;
  }

  .tw\\:p-0 {
    padding: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:p-0\\.5 {
    padding: calc(calc(var(--spacing)) * .5);
  }

  .tw\\:p-1 {
    padding: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:p-2 {
    padding: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:p-2\\.5 {
    padding: calc(calc(var(--spacing)) * 2.5);
  }

  .tw\\:p-3 {
    padding: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:p-4 {
    padding: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:p-6 {
    padding: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:p-8 {
    padding: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:p-\\[1px\\] {
    padding: 1px;
  }

  .tw\\:p-\\[3px\\] {
    padding: 3px;
  }

  .tw\\:p-\\[10px\\] {
    padding: 10px;
  }

  .tw\\:p-\\[16px\\] {
    padding: 16px;
  }

  .tw\\:px-0 {
    padding-inline: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:px-0\\.5 {
    padding-inline: calc(calc(var(--spacing)) * .5);
  }

  .tw\\:px-1 {
    padding-inline: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:px-1\\.5 {
    padding-inline: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:px-2 {
    padding-inline: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:px-2\\.5 {
    padding-inline: calc(calc(var(--spacing)) * 2.5);
  }

  .tw\\:px-3 {
    padding-inline: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:px-4 {
    padding-inline: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:px-6 {
    padding-inline: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:py-0 {
    padding-block: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:py-0\\.5 {
    padding-block: calc(calc(var(--spacing)) * .5);
  }

  .tw\\:py-1 {
    padding-block: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:py-1\\.5 {
    padding-block: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:py-2 {
    padding-block: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:py-3 {
    padding-block: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:py-4 {
    padding-block: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:py-6 {
    padding-block: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:py-8 {
    padding-block: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:py-\\[2px\\] {
    padding-block: 2px;
  }

  .tw\\:ps-1\\.5 {
    padding-inline-start: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:ps-2 {
    padding-inline-start: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:ps-2\\.5 {
    padding-inline-start: calc(calc(var(--spacing)) * 2.5);
  }

  .tw\\:ps-4 {
    padding-inline-start: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:ps-6 {
    padding-inline-start: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:ps-7 {
    padding-inline-start: calc(calc(var(--spacing)) * 7);
  }

  .tw\\:ps-8 {
    padding-inline-start: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:ps-9 {
    padding-inline-start: calc(calc(var(--spacing)) * 9);
  }

  .tw\\:ps-12 {
    padding-inline-start: calc(calc(var(--spacing)) * 12);
  }

  .tw\\:ps-\\[85px\\] {
    padding-inline-start: 85px;
  }

  .tw\\:ps-px {
    padding-inline-start: 1px;
  }

  .tw\\:pe-1 {
    padding-inline-end: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:pe-1\\.5 {
    padding-inline-end: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:pe-2 {
    padding-inline-end: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:pe-4 {
    padding-inline-end: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:pe-8 {
    padding-inline-end: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:pe-8\\! {
    padding-inline-end: calc(calc(var(--spacing)) * 8) !important;
  }

  .tw\\:pe-9 {
    padding-inline-end: calc(calc(var(--spacing)) * 9);
  }

  .tw\\:pe-\\[calc\\(138px\\+1rem\\)\\] {
    padding-inline-end: calc(138px + 1rem);
  }

  .tw\\:pe-\\[…\\] {
    padding-inline-end: …;
  }

  .tw\\:pt-0 {
    padding-top: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:pt-1 {
    padding-top: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:pt-2 {
    padding-top: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:pt-3 {
    padding-top: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:pt-4 {
    padding-top: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:pt-6 {
    padding-top: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:pr-0 {
    padding-right: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:pr-3 {
    padding-right: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:pr-4 {
    padding-right: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:pb-0 {
    padding-bottom: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:pb-1 {
    padding-bottom: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:pb-2 {
    padding-bottom: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:pb-3 {
    padding-bottom: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:pb-4 {
    padding-bottom: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:pb-8 {
    padding-bottom: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:pb-12 {
    padding-bottom: calc(calc(var(--spacing)) * 12);
  }

  .tw\\:pb-16 {
    padding-bottom: calc(calc(var(--spacing)) * 16);
  }

  .tw\\:pb-24 {
    padding-bottom: calc(calc(var(--spacing)) * 24);
  }

  .tw\\:pl-2 {
    padding-left: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:pl-3 {
    padding-left: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:pl-4 {
    padding-left: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:pl-5 {
    padding-left: calc(calc(var(--spacing)) * 5);
  }

  .tw\\:pl-6 {
    padding-left: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:pl-8 {
    padding-left: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:text-center {
    text-align: center;
  }

  .tw\\:text-end {
    text-align: end;
  }

  .tw\\:text-left {
    text-align: left;
  }

  .tw\\:text-right {
    text-align: right;
  }

  .tw\\:text-start {
    text-align: start;
  }

  .tw\\:align-middle {
    vertical-align: middle;
  }

  .tw\\:font-heading {
    font-family: var(--font-sans);
  }

  .tw\\:font-mono {
    font-family: var(--tw-font-mono);
  }

  .tw\\:font-sans {
    font-family: IBM Plex Sans Variable, sans-serif;
  }

  .tw\\:text-2xl {
    font-size: var(--tw-text-2xl);
    line-height: var(--tw-leading, var(--tw-text-2xl--line-height));
  }

  .tw\\:text-3xl {
    font-size: var(--tw-text-3xl);
    line-height: var(--tw-leading, var(--tw-text-3xl--line-height));
  }

  .tw\\:text-4xl {
    font-size: var(--tw-text-4xl);
    line-height: var(--tw-leading, var(--tw-text-4xl--line-height));
  }

  .tw\\:text-base {
    font-size: var(--tw-text-base);
    line-height: var(--tw-leading, var(--tw-text-base--line-height));
  }

  .tw\\:text-lg {
    font-size: var(--tw-text-lg);
    line-height: var(--tw-leading, var(--tw-text-lg--line-height));
  }

  .tw\\:text-sm {
    font-size: var(--tw-text-sm);
    line-height: var(--tw-leading, var(--tw-text-sm--line-height));
  }

  .tw\\:text-sm\\/relaxed {
    font-size: var(--tw-text-sm);
    line-height: var(--tw-leading-relaxed);
  }

  .tw\\:text-xl {
    font-size: var(--tw-text-xl);
    line-height: var(--tw-leading, var(--tw-text-xl--line-height));
  }

  .tw\\:text-xs {
    font-size: var(--tw-text-xs);
    line-height: var(--tw-leading, var(--tw-text-xs--line-height));
  }

  .tw\\:text-\\[0\\.8rem\\] {
    font-size: .8rem;
  }

  .tw\\:leading-6 {
    --tw-leading: calc(calc(var(--spacing)) * 6);
    line-height: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:leading-loose {
    --tw-leading: var(--tw-leading-loose);
    line-height: var(--tw-leading-loose);
  }

  .tw\\:leading-none {
    --tw-leading: 1;
    line-height: 1;
  }

  .tw\\:leading-relaxed {
    --tw-leading: var(--tw-leading-relaxed);
    line-height: var(--tw-leading-relaxed);
  }

  .tw\\:leading-snug {
    --tw-leading: var(--tw-leading-snug);
    line-height: var(--tw-leading-snug);
  }

  .tw\\:leading-tight {
    --tw-leading: var(--tw-leading-tight);
    line-height: var(--tw-leading-tight);
  }

  .tw\\:font-bold {
    --tw-font-weight: var(--tw-font-weight-bold);
    font-weight: var(--tw-font-weight-bold);
  }

  .tw\\:font-extrabold {
    --tw-font-weight: var(--tw-font-weight-extrabold);
    font-weight: var(--tw-font-weight-extrabold);
  }

  .tw\\:font-medium {
    --tw-font-weight: var(--tw-font-weight-medium);
    font-weight: var(--tw-font-weight-medium);
  }

  .tw\\:font-normal {
    --tw-font-weight: var(--tw-font-weight-normal);
    font-weight: var(--tw-font-weight-normal);
  }

  .tw\\:font-semibold {
    --tw-font-weight: var(--tw-font-weight-semibold);
    font-weight: var(--tw-font-weight-semibold);
  }

  .tw\\:tracking-normal {
    --tw-tracking: var(--tw-tracking-normal);
    letter-spacing: var(--tw-tracking-normal);
  }

  .tw\\:tracking-tight {
    --tw-tracking: var(--tw-tracking-tight);
    letter-spacing: var(--tw-tracking-tight);
  }

  .tw\\:tracking-wider {
    --tw-tracking: var(--tw-tracking-wider);
    letter-spacing: var(--tw-tracking-wider);
  }

  .tw\\:tracking-widest {
    --tw-tracking: var(--tw-tracking-widest);
    letter-spacing: var(--tw-tracking-widest);
  }

  .tw\\:text-balance {
    text-wrap: balance;
  }

  .tw\\:text-nowrap {
    text-wrap: nowrap;
  }

  .tw\\:text-wrap {
    text-wrap: wrap;
  }

  .tw\\:break-words {
    overflow-wrap: break-word;
  }

  .tw\\:text-clip {
    text-overflow: clip;
  }

  .tw\\:text-ellipsis {
    text-overflow: ellipsis;
  }

  .tw\\:whitespace-normal {
    white-space: normal;
  }

  .tw\\:whitespace-nowrap {
    white-space: nowrap;
  }

  .tw\\:whitespace-pre {
    white-space: pre;
  }

  .tw\\:whitespace-pre-line {
    white-space: pre-line;
  }

  .tw\\:whitespace-pre-wrap {
    white-space: pre-wrap;
  }

  .tw\\:\\[color\\:blue\\] {
    color: #00f;
  }

  .tw\\:text-accent-foreground {
    color: var(--accent-foreground);
  }

  .tw\\:text-amber-600 {
    color: var(--tw-color-amber-600);
  }

  .tw\\:text-background {
    color: var(--background);
  }

  .tw\\:text-blue-400 {
    color: var(--tw-color-blue-400);
  }

  .tw\\:text-blue-500 {
    color: var(--tw-color-blue-500);
  }

  .tw\\:text-blue-600 {
    color: var(--tw-color-blue-600);
  }

  .tw\\:text-blue-800 {
    color: var(--tw-color-blue-800);
  }

  .tw\\:text-card-foreground {
    color: var(--card-foreground);
  }

  .tw\\:text-current {
    color: currentColor;
  }

  .tw\\:text-destructive {
    color: var(--destructive);
  }

  .tw\\:text-foreground {
    color: var(--foreground);
  }

  .tw\\:text-foreground\\! {
    color: var(--foreground) !important;
  }

  .tw\\:text-foreground\\/30 {
    color: var(--foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:text-foreground\\/30 {
      color: color-mix(in oklab, var(--foreground) 30%, transparent);
    }
  }

  .tw\\:text-foreground\\/50 {
    color: var(--foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:text-foreground\\/50 {
      color: color-mix(in oklab, var(--foreground) 50%, transparent);
    }
  }

  .tw\\:text-foreground\\/60 {
    color: var(--foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:text-foreground\\/60 {
      color: color-mix(in oklab, var(--foreground) 60%, transparent);
    }
  }

  .tw\\:text-foreground\\/70 {
    color: var(--foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:text-foreground\\/70 {
      color: color-mix(in oklab, var(--foreground) 70%, transparent);
    }
  }

  .tw\\:text-gray-300 {
    color: var(--tw-color-gray-300);
  }

  .tw\\:text-gray-500 {
    color: var(--tw-color-gray-500);
  }

  .tw\\:text-gray-600 {
    color: var(--tw-color-gray-600);
  }

  .tw\\:text-gray-700 {
    color: var(--tw-color-gray-700);
  }

  .tw\\:text-gray-800 {
    color: var(--tw-color-gray-800);
  }

  .tw\\:text-green-600 {
    color: var(--tw-color-green-600);
  }

  .tw\\:text-green-700 {
    color: var(--tw-color-green-700);
  }

  .tw\\:text-green-800 {
    color: var(--tw-color-green-800);
  }

  .tw\\:text-inherit {
    color: inherit;
  }

  .tw\\:text-muted-foreground, .tw\\:text-muted-foreground\\/50 {
    color: var(--muted-foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:text-muted-foreground\\/50 {
      color: color-mix(in oklab, var(--muted-foreground) 50%, transparent);
    }
  }

  .tw\\:text-orange-800 {
    color: var(--tw-color-orange-800);
  }

  .tw\\:text-popover-foreground {
    color: var(--popover-foreground);
  }

  .tw\\:text-primary {
    color: var(--primary);
  }

  .tw\\:text-primary-foreground {
    color: var(--primary-foreground);
  }

  .tw\\:text-purple-900 {
    color: var(--tw-color-purple-900);
  }

  .tw\\:text-red-500 {
    color: var(--tw-color-red-500);
  }

  .tw\\:text-red-600 {
    color: var(--tw-color-red-600);
  }

  .tw\\:text-red-700 {
    color: var(--tw-color-red-700);
  }

  .tw\\:text-red-800 {
    color: var(--tw-color-red-800);
  }

  .tw\\:text-rose-600 {
    color: var(--tw-color-rose-600);
  }

  .tw\\:text-secondary-foreground {
    color: var(--secondary-foreground);
  }

  .tw\\:text-sidebar-accent-foreground {
    color: var(--sidebar-accent-foreground);
  }

  .tw\\:text-sidebar-foreground, .tw\\:text-sidebar-foreground\\/70 {
    color: var(--sidebar-foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:text-sidebar-foreground\\/70 {
      color: color-mix(in oklab, var(--sidebar-foreground) 70%, transparent);
    }
  }

  .tw\\:text-sky-600 {
    color: var(--tw-color-sky-600);
  }

  .tw\\:text-slate-900 {
    color: var(--tw-color-slate-900);
  }

  .tw\\:text-teal-600 {
    color: var(--tw-color-teal-600);
  }

  .tw\\:text-white {
    color: var(--tw-color-white);
  }

  .tw\\:text-yellow-400 {
    color: var(--tw-color-yellow-400);
  }

  .tw\\:text-yellow-600 {
    color: var(--tw-color-yellow-600);
  }

  .tw\\:text-yellow-700 {
    color: var(--tw-color-yellow-700);
  }

  .tw\\:capitalize {
    text-transform: capitalize;
  }

  .tw\\:uppercase {
    text-transform: uppercase;
  }

  .tw\\:italic {
    font-style: italic;
  }

  .tw\\:tabular-nums {
    --tw-numeric-spacing: tabular-nums;
    font-variant-numeric: var(--tw-ordinal, ) var(--tw-slashed-zero, ) var(--tw-numeric-figure, ) var(--tw-numeric-spacing, ) var(--tw-numeric-fraction, );
  }

  .tw\\:line-through {
    text-decoration-line: line-through;
  }

  .tw\\:underline {
    text-decoration-line: underline;
  }

  .tw\\:underline-offset-4 {
    text-underline-offset: 4px;
  }

  .tw\\:opacity-0 {
    opacity: 0;
  }

  .tw\\:opacity-40 {
    opacity: .4;
  }

  .tw\\:opacity-50 {
    opacity: .5;
  }

  .tw\\:opacity-60 {
    opacity: .6;
  }

  .tw\\:bg-blend-color {
    background-blend-mode: color;
  }

  .tw\\:shadow {
    --tw-shadow: 0 1px 3px 0 var(--tw-shadow-color, #0000001a), 0 1px 2px -1px var(--tw-shadow-color, #0000001a);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:shadow-\\[0_0_0_1px_var\\(--sidebar-border\\)\\] {
    --tw-shadow: 0 0 0 1px var(--tw-shadow-color, var(--sidebar-border));
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:shadow-lg {
    --tw-shadow: 0 10px 15px -3px var(--tw-shadow-color, #0000001a), 0 4px 6px -4px var(--tw-shadow-color, #0000001a);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:shadow-md {
    --tw-shadow: 0 4px 6px -1px var(--tw-shadow-color, #0000001a), 0 2px 4px -2px var(--tw-shadow-color, #0000001a);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:shadow-none {
    --tw-shadow: 0 0 #0000;
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:shadow-none\\! {
    --tw-shadow: 0 0 #0000 !important;
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) !important;
  }

  .tw\\:shadow-sm {
    --tw-shadow: 0 1px 3px 0 var(--tw-shadow-color, #0000001a), 0 1px 2px -1px var(--tw-shadow-color, #0000001a);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:shadow-xl {
    --tw-shadow: 0 20px 25px -5px var(--tw-shadow-color, #0000001a), 0 8px 10px -6px var(--tw-shadow-color, #0000001a);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:ring-0 {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:ring-1 {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:ring-2 {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:ring-background {
    --tw-ring-color: var(--background);
  }

  .tw\\:ring-foreground\\/10 {
    --tw-ring-color: var(--foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:ring-foreground\\/10 {
      --tw-ring-color: color-mix(in oklab, var(--foreground) 10%, transparent);
    }
  }

  .tw\\:ring-primary {
    --tw-ring-color: var(--primary);
  }

  .tw\\:ring-ring\\/50 {
    --tw-ring-color: var(--ring);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:ring-ring\\/50 {
      --tw-ring-color: color-mix(in oklab, var(--ring) 50%, transparent);
    }
  }

  .tw\\:ring-sidebar-ring {
    --tw-ring-color: var(--sidebar-ring);
  }

  .tw\\:ring-offset-2 {
    --tw-ring-offset-width: 2px;
    --tw-ring-offset-shadow: var(--tw-ring-inset, ) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  }

  .tw\\:ring-offset-background {
    --tw-ring-offset-color: var(--background);
  }

  .tw\\:ring-offset-white {
    --tw-ring-offset-color: var(--tw-color-white);
  }

  .tw\\:outline-hidden {
    --tw-outline-style: none;
    outline-style: none;
  }

  @media (forced-colors: active) {
    .tw\\:outline-hidden {
      outline-offset: 2px;
      outline: 2px solid #0000;
    }
  }

  .tw\\:drop-shadow-sm {
    --tw-drop-shadow-size: drop-shadow(0 1px 2px var(--tw-drop-shadow-color, #00000026));
    --tw-drop-shadow: drop-shadow(var(--tw-drop-shadow-sm));
    filter: var(--tw-blur, ) var(--tw-brightness, ) var(--tw-contrast, ) var(--tw-grayscale, ) var(--tw-hue-rotate, ) var(--tw-invert, ) var(--tw-saturate, ) var(--tw-sepia, ) var(--tw-drop-shadow, );
  }

  .tw\\:transition {
    transition-property: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke, --tw-gradient-from, --tw-gradient-via, --tw-gradient-to, opacity, box-shadow, transform, translate, scale, rotate, filter, -webkit-backdrop-filter, backdrop-filter, display, content-visibility, overlay, pointer-events;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:transition-\\[color\\,box-shadow\\] {
    transition-property: color, box-shadow;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:transition-\\[left\\,right\\,width\\] {
    transition-property: left, right, width;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:transition-\\[margin\\,opacity\\] {
    transition-property: margin, opacity;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:transition-\\[width\\,height\\,padding\\] {
    transition-property: width, height, padding;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:transition-\\[width\\] {
    transition-property: width;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:transition-all {
    transition-property: all;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:transition-colors {
    transition-property: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke, --tw-gradient-from, --tw-gradient-via, --tw-gradient-to;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:transition-opacity {
    transition-property: opacity;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:transition-transform {
    transition-property: transform, translate, scale, rotate;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:transition-none {
    transition-property: none;
  }

  .tw\\:duration-100 {
    --tw-duration: .1s;
    transition-duration: .1s;
  }

  .tw\\:duration-200 {
    --tw-duration: .2s;
    transition-duration: .2s;
  }

  .tw\\:ease-linear {
    --tw-ease: linear;
    transition-timing-function: linear;
  }

  .tw\\:prose-quoteless :where(blockquote p:first-of-type):not(:where([class~="not-prose"], [class~="not-prose"] *)):before, .tw\\:prose-quoteless :where(blockquote p:last-of-type):not(:where([class~="not-prose"], [class~="not-prose"] *)):after {
    content: none;
  }

  .tw\\:outline-none {
    --tw-outline-style: none;
    outline-style: none;
  }

  .tw\\:select-none {
    -webkit-user-select: none;
    user-select: none;
  }

  .tw\\:\\[unicode-bidi\\:plaintext\\] {
    unicode-bidi: plaintext;
  }

  .tw\\:group-focus-within\\/menu-item\\:opacity-100:is(:where(.tw\\:group\\/menu-item):focus-within *) {
    opacity: 1;
  }

  @media (hover: hover) {
    .tw\\:group-hover\\:visible:is(:where(.tw\\:group):hover *) {
      visibility: visible;
    }

    .tw\\:group-hover\\:hidden:is(:where(.tw\\:group):hover *) {
      display: none;
    }

    .tw\\:group-hover\\:opacity-100:is(:where(.tw\\:group):hover *), .tw\\:group-hover\\/menu-item\\:opacity-100:is(:where(.tw\\:group\\/menu-item):hover *) {
      opacity: 1;
    }
  }

  .tw\\:group-focus\\/context-menu-item\\:text-accent-foreground:is(:where(.tw\\:group\\/context-menu-item):focus *), .tw\\:group-focus\\/dropdown-menu-item\\:text-accent-foreground:is(:where(.tw\\:group\\/dropdown-menu-item):focus *), .tw\\:group-focus\\/menubar-item\\:text-accent-foreground:is(:where(.tw\\:group\\/menubar-item):focus *) {
    color: var(--accent-foreground);
  }

  .tw\\:group-has-disabled\\/field\\:opacity-50:is(:where(.tw\\:group\\/field):has(:disabled) *) {
    opacity: .5;
  }

  .tw\\:group-has-data-\\[sidebar\\=menu-action\\]\\/menu-item\\:pe-8:is(:where(.tw\\:group\\/menu-item):has([data-sidebar="menu-action"]) *) {
    padding-inline-end: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:group-has-data-\\[size\\=lg\\]\\/avatar-group\\:size-10:is(:where(.tw\\:group\\/avatar-group):has([data-size="lg"]) *) {
    width: calc(calc(var(--spacing)) * 10);
    height: calc(calc(var(--spacing)) * 10);
  }

  .tw\\:group-has-data-\\[size\\=sm\\]\\/avatar-group\\:size-6:is(:where(.tw\\:group\\/avatar-group):has([data-size="sm"]) *) {
    width: calc(calc(var(--spacing)) * 6);
    height: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:group-has-\\[\\>input\\]\\/input-group\\:pt-2:is(:where(.tw\\:group\\/input-group):has( > input) *) {
    padding-top: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:group-has-\\[\\>input\\]\\/input-group\\:pb-2:is(:where(.tw\\:group\\/input-group):has( > input) *) {
    padding-bottom: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:group-has-\\[\\>svg\\]\\/alert\\:col-start-2:is(:where(.tw\\:group\\/alert):has( > svg) *) {
    grid-column-start: 2;
  }

  .tw\\:group-data-\\[collapsible\\=icon\\]\\:-mt-8:is(:where(.tw\\:group)[data-collapsible="icon"] *) {
    margin-top: calc(calc(var(--spacing)) * -8);
  }

  .tw\\:group-data-\\[collapsible\\=icon\\]\\:hidden:is(:where(.tw\\:group)[data-collapsible="icon"] *) {
    display: none;
  }

  .tw\\:group-data-\\[collapsible\\=icon\\]\\:size-8\\!:is(:where(.tw\\:group)[data-collapsible="icon"] *) {
    width: calc(calc(var(--spacing)) * 8) !important;
    height: calc(calc(var(--spacing)) * 8) !important;
  }

  .tw\\:group-data-\\[collapsible\\=icon\\]\\:w-\\(--sidebar-width-icon\\):is(:where(.tw\\:group)[data-collapsible="icon"] *) {
    width: var(--sidebar-width-icon);
  }

  .tw\\:group-data-\\[collapsible\\=icon\\]\\:w-\\[calc\\(var\\(--sidebar-width-icon\\)\\+\\(--spacing\\(4\\)\\)\\)\\]:is(:where(.tw\\:group)[data-collapsible="icon"] *) {
    width: calc(var(--sidebar-width-icon) + (calc(calc(var(--spacing)) * 4)));
  }

  .tw\\:group-data-\\[collapsible\\=icon\\]\\:w-\\[calc\\(var\\(--sidebar-width-icon\\)\\+\\(--spacing\\(4\\)\\)\\+2px\\)\\]:is(:where(.tw\\:group)[data-collapsible="icon"] *) {
    width: calc(var(--sidebar-width-icon) + (calc(calc(var(--spacing)) * 4)) + 2px);
  }

  .tw\\:group-data-\\[collapsible\\=icon\\]\\:overflow-hidden:is(:where(.tw\\:group)[data-collapsible="icon"] *) {
    overflow: hidden;
  }

  .tw\\:group-data-\\[collapsible\\=icon\\]\\:p-0\\!:is(:where(.tw\\:group)[data-collapsible="icon"] *) {
    padding: calc(calc(var(--spacing)) * 0) !important;
  }

  .tw\\:group-data-\\[collapsible\\=icon\\]\\:p-2\\!:is(:where(.tw\\:group)[data-collapsible="icon"] *) {
    padding: calc(calc(var(--spacing)) * 2) !important;
  }

  .tw\\:group-data-\\[collapsible\\=icon\\]\\:opacity-0:is(:where(.tw\\:group)[data-collapsible="icon"] *) {
    opacity: 0;
  }

  .tw\\:group-data-\\[collapsible\\=offcanvas\\]\\:right-\\[calc\\(var\\(--sidebar-width\\)\\*-1\\)\\]:is(:where(.tw\\:group)[data-collapsible="offcanvas"] *) {
    right: calc(var(--sidebar-width) * -1);
  }

  .tw\\:group-data-\\[collapsible\\=offcanvas\\]\\:left-\\[calc\\(var\\(--sidebar-width\\)\\*-1\\)\\]:is(:where(.tw\\:group)[data-collapsible="offcanvas"] *) {
    left: calc(var(--sidebar-width) * -1);
  }

  .tw\\:group-data-\\[collapsible\\=offcanvas\\]\\:w-0:is(:where(.tw\\:group)[data-collapsible="offcanvas"] *) {
    width: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:group-data-\\[collapsible\\=offcanvas\\]\\:translate-x-0:is(:where(.tw\\:group)[data-collapsible="offcanvas"] *) {
    --tw-translate-x: calc(calc(var(--spacing)) * 0);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:group-data-\\[disabled\\=true\\]\\:pointer-events-none:is(:where(.tw\\:group)[data-disabled="true"] *) {
    pointer-events: none;
  }

  .tw\\:group-data-\\[disabled\\=true\\]\\:opacity-50:is(:where(.tw\\:group)[data-disabled="true"] *), .tw\\:group-data-\\[disabled\\=true\\]\\/input-group\\:opacity-50:is(:where(.tw\\:group\\/input-group)[data-disabled="true"] *) {
    opacity: .5;
  }

  .tw\\:group-data-\\[side\\=primary\\]\\:-right-4:is(:where(.tw\\:group)[data-side="primary"] *) {
    right: calc(calc(var(--spacing)) * -4);
  }

  .tw\\:group-data-\\[side\\=primary\\]\\:border-e:is(:where(.tw\\:group)[data-side="primary"] *) {
    border-inline-end-style: var(--tw-border-style);
    border-inline-end-width: 1px;
  }

  .tw\\:group-data-\\[side\\=secondary\\]\\:left-0:is(:where(.tw\\:group)[data-side="secondary"] *) {
    left: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:group-data-\\[side\\=secondary\\]\\:rotate-180:is(:where(.tw\\:group)[data-side="secondary"] *) {
    rotate: 180deg;
  }

  .tw\\:group-data-\\[side\\=secondary\\]\\:border-s:is(:where(.tw\\:group)[data-side="secondary"] *) {
    border-inline-start-style: var(--tw-border-style);
    border-inline-start-width: 1px;
  }

  .tw\\:group-data-\\[size\\=default\\]\\/avatar\\:size-2\\.5:is(:where(.tw\\:group\\/avatar)[data-size="default"] *) {
    width: calc(calc(var(--spacing)) * 2.5);
    height: calc(calc(var(--spacing)) * 2.5);
  }

  .tw\\:group-data-\\[size\\=default\\]\\/switch\\:size-4:is(:where(.tw\\:group\\/switch)[data-size="default"] *) {
    width: calc(calc(var(--spacing)) * 4);
    height: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:group-data-\\[size\\=lg\\]\\/avatar\\:size-3:is(:where(.tw\\:group\\/avatar)[data-size="lg"] *) {
    width: calc(calc(var(--spacing)) * 3);
    height: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:group-data-\\[size\\=sm\\]\\/avatar\\:size-2:is(:where(.tw\\:group\\/avatar)[data-size="sm"] *) {
    width: calc(calc(var(--spacing)) * 2);
    height: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:group-data-\\[size\\=sm\\]\\/avatar\\:text-xs:is(:where(.tw\\:group\\/avatar)[data-size="sm"] *) {
    font-size: var(--tw-text-xs);
    line-height: var(--tw-leading, var(--tw-text-xs--line-height));
  }

  .tw\\:group-data-\\[size\\=sm\\]\\/card\\:p-3:is(:where(.tw\\:group\\/card)[data-size="sm"] *) {
    padding: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:group-data-\\[size\\=sm\\]\\/card\\:px-3:is(:where(.tw\\:group\\/card)[data-size="sm"] *) {
    padding-inline: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:group-data-\\[size\\=sm\\]\\/card\\:text-sm:is(:where(.tw\\:group\\/card)[data-size="sm"] *) {
    font-size: var(--tw-text-sm);
    line-height: var(--tw-leading, var(--tw-text-sm--line-height));
  }

  .tw\\:group-data-\\[size\\=sm\\]\\/switch\\:size-3:is(:where(.tw\\:group\\/switch)[data-size="sm"] *) {
    width: calc(calc(var(--spacing)) * 3);
    height: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:group-data-\\[spacing\\=0\\]\\/toggle-group\\:rounded-none:is(:where(.tw\\:group\\/toggle-group)[data-spacing="0"] *) {
    border-radius: 0;
  }

  .tw\\:group-data-\\[spacing\\=0\\]\\/toggle-group\\:px-2:is(:where(.tw\\:group\\/toggle-group)[data-spacing="0"] *) {
    padding-inline: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:group-data-\\[variant\\=floating\\]\\:rounded-lg:is(:where(.tw\\:group)[data-variant="floating"] *) {
    border-radius: var(--radius);
  }

  .tw\\:group-data-\\[variant\\=floating\\]\\:shadow-sm:is(:where(.tw\\:group)[data-variant="floating"] *) {
    --tw-shadow: 0 1px 3px 0 var(--tw-shadow-color, #0000001a), 0 1px 2px -1px var(--tw-shadow-color, #0000001a);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:group-data-\\[variant\\=floating\\]\\:ring-1:is(:where(.tw\\:group)[data-variant="floating"] *) {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:group-data-\\[variant\\=floating\\]\\:ring-sidebar-border:is(:where(.tw\\:group)[data-variant="floating"] *) {
    --tw-ring-color: var(--sidebar-border);
  }

  .tw\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:bg-transparent:is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *) {
    background-color: #0000;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=bottom\\]\\/drawer-content\\:mx-auto:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="bottom"] *) {
    margin-inline: auto;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=bottom\\]\\/drawer-content\\:mt-4:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="bottom"] *) {
    margin-top: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=bottom\\]\\/drawer-content\\:block:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="bottom"] *) {
    display: block;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=bottom\\]\\/drawer-content\\:h-1\\.5:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="bottom"] *) {
    height: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=bottom\\]\\/drawer-content\\:w-\\[100px\\]:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="bottom"] *) {
    width: 100px;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=bottom\\]\\/drawer-content\\:text-center:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="bottom"] *) {
    text-align: center;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=left\\]\\/drawer-content\\:my-auto:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="left"] *) {
    margin-block: auto;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=left\\]\\/drawer-content\\:me-4:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="left"] *) {
    margin-inline-end: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=left\\]\\/drawer-content\\:block:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="left"] *) {
    display: block;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=left\\]\\/drawer-content\\:h-\\[100px\\]:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="left"] *) {
    height: 100px;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=left\\]\\/drawer-content\\:w-1\\.5:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="left"] *) {
    width: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=right\\]\\/drawer-content\\:my-auto:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="right"] *) {
    margin-block: auto;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=right\\]\\/drawer-content\\:ms-4:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="right"] *) {
    margin-inline-start: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=right\\]\\/drawer-content\\:block:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="right"] *) {
    display: block;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=right\\]\\/drawer-content\\:h-\\[100px\\]:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="right"] *) {
    height: 100px;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=right\\]\\/drawer-content\\:w-1\\.5:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="right"] *) {
    width: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=top\\]\\/drawer-content\\:mx-auto:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="top"] *) {
    margin-inline: auto;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=top\\]\\/drawer-content\\:mb-4:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="top"] *) {
    margin-bottom: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=top\\]\\/drawer-content\\:block:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="top"] *) {
    display: block;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=top\\]\\/drawer-content\\:h-1\\.5:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="top"] *) {
    height: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=top\\]\\/drawer-content\\:w-\\[100px\\]:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="top"] *) {
    width: 100px;
  }

  .tw\\:group-data-\\[vaul-drawer-direction\\=top\\]\\/drawer-content\\:text-center:is(:where(.tw\\:group\\/drawer-content)[data-vaul-drawer-direction="top"] *) {
    text-align: center;
  }

  .tw\\:group-data-selected\\/command-item\\:text-foreground:is(:where(.tw\\:group\\/command-item):where([data-selected="true"]) *) {
    color: var(--foreground);
  }

  .tw\\:group-data-horizontal\\/tabs\\:h-8:is(:where(.tw\\:group\\/tabs):where([data-orientation="horizontal"]) *) {
    height: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:group-data-vertical\\/tabs\\:h-fit:is(:where(.tw\\:group\\/tabs):where([data-orientation="vertical"]) *) {
    height: fit-content;
  }

  .tw\\:group-data-vertical\\/tabs\\:w-full:is(:where(.tw\\:group\\/tabs):where([data-orientation="vertical"]) *) {
    width: 100%;
  }

  .tw\\:group-data-vertical\\/tabs\\:flex-col:is(:where(.tw\\:group\\/tabs):where([data-orientation="vertical"]) *) {
    flex-direction: column;
  }

  .tw\\:group-data-vertical\\/tabs\\:justify-start:is(:where(.tw\\:group\\/tabs):where([data-orientation="vertical"]) *) {
    justify-content: flex-start;
  }

  @media (hover: hover) {
    .tw\\:peer-hover\\/menu-button\\:text-sidebar-accent-foreground:is(:where(.tw\\:peer\\/menu-button):hover ~ *) {
      color: var(--sidebar-accent-foreground);
    }

    .tw\\:peer-focus\\:group-hover\\:text-blue-500:is(:where(.tw\\:peer):focus ~ *):is(:where(.tw\\:group):hover *) {
      color: var(--tw-color-blue-500);
    }
  }

  .tw\\:peer-disabled\\:cursor-not-allowed:is(:where(.tw\\:peer):disabled ~ *) {
    cursor: not-allowed;
  }

  .tw\\:peer-disabled\\:opacity-50:is(:where(.tw\\:peer):disabled ~ *) {
    opacity: .5;
  }

  .tw\\:peer-data-\\[size\\=default\\]\\/menu-button\\:top-1\\.5:is(:where(.tw\\:peer\\/menu-button)[data-size="default"] ~ *) {
    top: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:peer-data-\\[size\\=lg\\]\\/menu-button\\:top-2\\.5:is(:where(.tw\\:peer\\/menu-button)[data-size="lg"] ~ *) {
    top: calc(calc(var(--spacing)) * 2.5);
  }

  .tw\\:peer-data-\\[size\\=sm\\]\\/menu-button\\:top-1:is(:where(.tw\\:peer\\/menu-button)[data-size="sm"] ~ *) {
    top: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:peer-data-active\\/menu-button\\:text-sidebar-accent-foreground:is(:is(:where(.tw\\:peer\\/menu-button):where([data-state="active"]), :where(.tw\\:peer\\/menu-button):where([data-active]:not([data-active="false"]))) ~ *) {
    color: var(--sidebar-accent-foreground);
  }

  .tw\\:file\\:inline-flex::file-selector-button {
    display: inline-flex;
  }

  .tw\\:file\\:h-6::file-selector-button {
    height: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:file\\:border-0::file-selector-button {
    border-style: var(--tw-border-style);
    border-width: 0;
  }

  .tw\\:file\\:bg-transparent::file-selector-button {
    background-color: #0000;
  }

  .tw\\:file\\:text-sm::file-selector-button {
    font-size: var(--tw-text-sm);
    line-height: var(--tw-leading, var(--tw-text-sm--line-height));
  }

  .tw\\:file\\:font-medium::file-selector-button {
    --tw-font-weight: var(--tw-font-weight-medium);
    font-weight: var(--tw-font-weight-medium);
  }

  .tw\\:file\\:text-foreground::file-selector-button {
    color: var(--foreground);
  }

  .tw\\:placeholder\\:text-muted-foreground::placeholder {
    color: var(--muted-foreground);
  }

  .tw\\:placeholder\\:text-slate-400::placeholder {
    color: var(--tw-color-slate-400);
  }

  .tw\\:before\\:absolute:before {
    content: var(--tw-content);
    position: absolute;
  }

  .tw\\:before\\:top-0\\.5:before {
    content: var(--tw-content);
    top: calc(calc(var(--spacing)) * .5);
  }

  .tw\\:before\\:left-0:before {
    content: var(--tw-content);
    left: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:before\\:block:before {
    content: var(--tw-content);
    display: block;
  }

  .tw\\:before\\:hidden:before {
    content: var(--tw-content);
    display: none;
  }

  .tw\\:before\\:h-4:before {
    content: var(--tw-content);
    height: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:before\\:w-4:before {
    content: var(--tw-content);
    width: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:before\\:cursor-pointer:before {
    content: var(--tw-content);
    cursor: pointer;
  }

  .tw\\:before\\:rounded:before {
    content: var(--tw-content);
    border-radius: .25rem;
  }

  .tw\\:before\\:border:before {
    content: var(--tw-content);
    border-style: var(--tw-border-style);
    border-width: 1px;
  }

  .tw\\:before\\:border-primary:before {
    content: var(--tw-content);
    border-color: var(--primary);
  }

  .tw\\:before\\:bg-primary:before {
    content: var(--tw-content);
    background-color: var(--primary);
  }

  .tw\\:before\\:bg-cover:before {
    content: var(--tw-content);
    background-size: cover;
  }

  .tw\\:before\\:bg-no-repeat:before {
    content: var(--tw-content);
    background-repeat: no-repeat;
  }

  .tw\\:before\\:content-\\[\\"\\"\\]:before {
    --tw-content: "";
    content: var(--tw-content);
  }

  .tw\\:after\\:absolute:after {
    content: var(--tw-content);
    position: absolute;
  }

  .tw\\:after\\:-inset-2:after {
    content: var(--tw-content);
    inset: calc(calc(var(--spacing)) * -2);
  }

  .tw\\:after\\:inset-0:after {
    content: var(--tw-content);
    inset: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:after\\:-inset-x-3:after {
    content: var(--tw-content);
    inset-inline: calc(calc(var(--spacing)) * -3);
  }

  .tw\\:after\\:-inset-y-2:after {
    content: var(--tw-content);
    inset-block: calc(calc(var(--spacing)) * -2);
  }

  .tw\\:after\\:inset-y-0:after {
    content: var(--tw-content);
    inset-block: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:after\\:start-1\\/2:after {
    content: var(--tw-content);
    inset-inline-start: 50%;
  }

  .tw\\:after\\:top-\\[6px\\]:after {
    content: var(--tw-content);
    top: 6px;
  }

  .tw\\:after\\:right-\\[7px\\]:after {
    content: var(--tw-content);
    right: 7px;
  }

  .tw\\:after\\:left-\\[7px\\]:after {
    content: var(--tw-content);
    left: 7px;
  }

  .tw\\:after\\:block:after {
    content: var(--tw-content);
    display: block;
  }

  .tw\\:after\\:hidden:after {
    content: var(--tw-content);
    display: none;
  }

  .tw\\:after\\:h-0\\.5:after {
    content: var(--tw-content);
    height: calc(calc(var(--spacing)) * .5);
  }

  .tw\\:after\\:h-\\[6px\\]:after {
    content: var(--tw-content);
    height: 6px;
  }

  .tw\\:after\\:w-1:after {
    content: var(--tw-content);
    width: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:after\\:w-\\[2px\\]:after {
    content: var(--tw-content);
    width: 2px;
  }

  .tw\\:after\\:w-\\[3px\\]:after {
    content: var(--tw-content);
    width: 3px;
  }

  .tw\\:after\\:-translate-x-1\\/2:after {
    content: var(--tw-content);
    --tw-translate-x: calc(calc(1 / 2 * 100%) * -1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:after\\:rotate-45:after {
    content: var(--tw-content);
    rotate: 45deg;
  }

  .tw\\:after\\:cursor-pointer:after {
    content: var(--tw-content);
    cursor: pointer;
  }

  .tw\\:after\\:rounded-full:after {
    content: var(--tw-content);
    border-radius: 3.40282e38px;
  }

  .tw\\:after\\:border:after {
    content: var(--tw-content);
    border-style: var(--tw-border-style);
    border-width: 1px;
  }

  .tw\\:after\\:border-t-0:after {
    content: var(--tw-content);
    border-top-style: var(--tw-border-style);
    border-top-width: 0;
  }

  .tw\\:after\\:border-r-2:after {
    content: var(--tw-content);
    border-right-style: var(--tw-border-style);
    border-right-width: 2px;
  }

  .tw\\:after\\:border-b-2:after {
    content: var(--tw-content);
    border-bottom-style: var(--tw-border-style);
    border-bottom-width: 2px;
  }

  .tw\\:after\\:border-l-0:after {
    content: var(--tw-content);
    border-left-style: var(--tw-border-style);
    border-left-width: 0;
  }

  .tw\\:after\\:border-solid:after {
    content: var(--tw-content);
    --tw-border-style: solid;
    border-style: solid;
  }

  .tw\\:after\\:border-border:after {
    content: var(--tw-content);
    border-color: var(--border);
  }

  .tw\\:after\\:border-white:after {
    content: var(--tw-content);
    border-color: var(--tw-color-white);
  }

  .tw\\:after\\:bg-foreground:after {
    content: var(--tw-content);
    background-color: var(--foreground);
  }

  .tw\\:after\\:bg-muted:after {
    content: var(--tw-content);
    background-color: var(--muted);
  }

  .tw\\:after\\:opacity-0:after {
    content: var(--tw-content);
    opacity: 0;
  }

  .tw\\:after\\:mix-blend-darken:after {
    content: var(--tw-content);
    mix-blend-mode: darken;
  }

  .tw\\:after\\:transition-opacity:after {
    content: var(--tw-content);
    transition-property: opacity;
    transition-timing-function: var(--tw-ease, var(--tw-default-transition-timing-function));
    transition-duration: var(--tw-duration, var(--tw-default-transition-duration));
  }

  .tw\\:after\\:content-\\[\\"\\"\\]:after {
    --tw-content: "";
    content: var(--tw-content);
  }

  .tw\\:group-data-\\[collapsible\\=offcanvas\\]\\:after\\:start-full:is(:where(.tw\\:group)[data-collapsible="offcanvas"] *):after {
    content: var(--tw-content);
    inset-inline-start: 100%;
  }

  .tw\\:group-data-horizontal\\/tabs\\:after\\:inset-x-0:is(:where(.tw\\:group\\/tabs):where([data-orientation="horizontal"]) *):after {
    content: var(--tw-content);
    inset-inline: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:group-data-horizontal\\/tabs\\:after\\:bottom-\\[-5px\\]:is(:where(.tw\\:group\\/tabs):where([data-orientation="horizontal"]) *):after {
    content: var(--tw-content);
    bottom: -5px;
  }

  .tw\\:group-data-horizontal\\/tabs\\:after\\:h-0\\.5:is(:where(.tw\\:group\\/tabs):where([data-orientation="horizontal"]) *):after {
    content: var(--tw-content);
    height: calc(calc(var(--spacing)) * .5);
  }

  .tw\\:group-data-vertical\\/tabs\\:after\\:inset-y-0:is(:where(.tw\\:group\\/tabs):where([data-orientation="vertical"]) *):after {
    content: var(--tw-content);
    inset-block: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:group-data-vertical\\/tabs\\:after\\:-end-1:is(:where(.tw\\:group\\/tabs):where([data-orientation="vertical"]) *):after {
    content: var(--tw-content);
    inset-inline-end: calc(calc(var(--spacing)) * -1);
  }

  .tw\\:group-data-vertical\\/tabs\\:after\\:w-0\\.5:is(:where(.tw\\:group\\/tabs):where([data-orientation="vertical"]) *):after {
    content: var(--tw-content);
    width: calc(calc(var(--spacing)) * .5);
  }

  .tw\\:first\\:mt-0:first-child {
    margin-top: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:last\\:border-b-0:last-child {
    border-bottom-style: var(--tw-border-style);
    border-bottom-width: 0;
  }

  .tw\\:even\\:bg-muted:nth-child(2n) {
    background-color: var(--muted);
  }

  .tw\\:focus-within\\:ring-2:focus-within {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:focus-within\\:ring-ring:focus-within {
    --tw-ring-color: var(--ring);
  }

  .tw\\:focus-within\\:ring-offset-1:focus-within {
    --tw-ring-offset-width: 1px;
    --tw-ring-offset-shadow: var(--tw-ring-inset, ) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  }

  @media (hover: hover) {
    .tw\\:hover\\:-mt-4:hover {
      margin-top: calc(calc(var(--spacing)) * -4);
    }

    .tw\\:hover\\:cursor-pointer:hover {
      cursor: pointer;
    }

    .tw\\:hover\\:bg-accent:hover, .tw\\:hover\\:bg-accent\\/30:hover {
      background-color: var(--accent);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:hover\\:bg-accent\\/30:hover {
        background-color: color-mix(in oklab, var(--accent) 30%, transparent);
      }
    }

    .tw\\:hover\\:bg-accent\\/80:hover {
      background-color: var(--accent);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:hover\\:bg-accent\\/80:hover {
        background-color: color-mix(in oklab, var(--accent) 80%, transparent);
      }
    }

    .tw\\:hover\\:bg-blue-600:hover {
      background-color: var(--tw-color-blue-600);
    }

    .tw\\:hover\\:bg-destructive\\/20:hover {
      background-color: var(--destructive);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:hover\\:bg-destructive\\/20:hover {
        background-color: color-mix(in oklab, var(--destructive) 20%, transparent);
      }
    }

    .tw\\:hover\\:bg-gray-50:hover {
      background-color: var(--tw-color-gray-50);
    }

    .tw\\:hover\\:bg-input:hover {
      background-color: var(--input);
    }

    .tw\\:hover\\:bg-muted:hover, .tw\\:hover\\:bg-muted\\/50:hover {
      background-color: var(--muted);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:hover\\:bg-muted\\/50:hover {
        background-color: color-mix(in oklab, var(--muted) 50%, transparent);
      }
    }

    .tw\\:hover\\:bg-muted\\/80:hover {
      background-color: var(--muted);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:hover\\:bg-muted\\/80:hover {
        background-color: color-mix(in oklab, var(--muted) 80%, transparent);
      }
    }

    .tw\\:hover\\:bg-primary\\/10:hover {
      background-color: var(--primary);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:hover\\:bg-primary\\/10:hover {
        background-color: color-mix(in oklab, var(--primary) 10%, transparent);
      }
    }

    .tw\\:hover\\:bg-primary\\/70:hover {
      background-color: var(--primary);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:hover\\:bg-primary\\/70:hover {
        background-color: color-mix(in oklab, var(--primary) 70%, transparent);
      }
    }

    .tw\\:hover\\:bg-primary\\/90:hover {
      background-color: var(--primary);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:hover\\:bg-primary\\/90:hover {
        background-color: color-mix(in oklab, var(--primary) 90%, transparent);
      }
    }

    .tw\\:hover\\:bg-red-500:hover {
      background-color: var(--tw-color-red-500);
    }

    .tw\\:hover\\:bg-secondary:hover, .tw\\:hover\\:bg-secondary\\/80:hover {
      background-color: var(--secondary);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:hover\\:bg-secondary\\/80:hover {
        background-color: color-mix(in oklab, var(--secondary) 80%, transparent);
      }
    }

    .tw\\:hover\\:bg-sidebar-accent:hover {
      background-color: var(--sidebar-accent);
    }

    .tw\\:hover\\:bg-transparent:hover {
      background-color: #0000;
    }

    .tw\\:hover\\:text-foreground:hover {
      color: var(--foreground);
    }

    .tw\\:hover\\:text-muted-foreground:hover {
      color: var(--muted-foreground);
    }

    .tw\\:hover\\:text-primary-foreground:hover {
      color: var(--primary-foreground);
    }

    .tw\\:hover\\:text-sidebar-accent-foreground:hover {
      color: var(--sidebar-accent-foreground);
    }

    .tw\\:hover\\:underline:hover {
      text-decoration-line: underline;
    }

    .tw\\:hover\\:opacity-80:hover {
      opacity: .8;
    }

    .tw\\:hover\\:opacity-100:hover {
      opacity: 1;
    }

    .tw\\:hover\\:shadow-\\[0_0_0_1px_var\\(--sidebar-accent\\)\\]:hover {
      --tw-shadow: 0 0 0 1px var(--tw-shadow-color, var(--sidebar-accent));
      box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
    }

    .tw\\:hover\\:shadow-md:hover {
      --tw-shadow: 0 4px 6px -1px var(--tw-shadow-color, #0000001a), 0 2px 4px -2px var(--tw-shadow-color, #0000001a);
      box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
    }

    .tw\\:hover\\:ring-3:hover {
      --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(3px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
      box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
    }

    .tw\\:hover\\:group-data-\\[collapsible\\=offcanvas\\]\\:bg-sidebar:hover:is(:where(.tw\\:group)[data-collapsible="offcanvas"] *) {
      background-color: var(--sidebar);
    }

    .tw\\:hover\\:after\\:bg-sidebar-border:hover:after {
      content: var(--tw-content);
      background-color: var(--sidebar-border);
    }
  }

  .tw\\:focus\\:relative:focus {
    position: relative;
  }

  .tw\\:focus\\:z-10:focus {
    z-index: 10;
  }

  .tw\\:focus\\:bg-accent:focus {
    background-color: var(--accent);
  }

  .tw\\:focus\\:bg-muted:focus {
    background-color: var(--muted);
  }

  .tw\\:focus\\:text-accent-foreground:focus {
    color: var(--accent-foreground);
  }

  .tw\\:focus\\:text-foreground:focus {
    color: var(--foreground);
  }

  .tw\\:focus\\:ring-2:focus {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:focus\\:ring-ring:focus {
    --tw-ring-color: var(--ring);
  }

  .tw\\:focus\\:ring-offset-1:focus {
    --tw-ring-offset-width: 1px;
    --tw-ring-offset-shadow: var(--tw-ring-inset, ) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  }

  .tw\\:focus\\:ring-offset-background:focus {
    --tw-ring-offset-color: var(--background);
  }

  .tw\\:focus\\:outline-hidden:focus {
    --tw-outline-style: none;
    outline-style: none;
  }

  @media (forced-colors: active) {
    .tw\\:focus\\:outline-hidden:focus {
      outline-offset: 2px;
      outline: 2px solid #0000;
    }
  }

  :is(.tw\\:focus\\:\\*\\*\\:text-accent-foreground:focus *), :is(.tw\\:not-data-\\[variant\\=destructive\\]\\:focus\\:\\*\\*\\:text-accent-foreground:not([data-variant="destructive"]):focus *) {
    color: var(--accent-foreground);
  }

  .tw\\:focus-visible\\:z-10:focus-visible {
    z-index: 10;
  }

  .tw\\:focus-visible\\:border-destructive\\/40:focus-visible {
    border-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:focus-visible\\:border-destructive\\/40:focus-visible {
      border-color: color-mix(in oklab, var(--destructive) 40%, transparent);
    }
  }

  .tw\\:focus-visible\\:border-ring:focus-visible {
    border-color: var(--ring);
  }

  .tw\\:focus-visible\\:ring-0:focus-visible {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:focus-visible\\:ring-1:focus-visible {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:focus-visible\\:ring-2:focus-visible {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:focus-visible\\:ring-3:focus-visible, .tw\\:focus-visible\\:ring-\\[3px\\]:focus-visible {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(3px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:focus-visible\\:ring-\\[color\\:hsl\\(240\\,5\\%\\,64\\.9\\%\\)\\]:focus-visible {
    --tw-ring-color: #a1a1aa;
  }

  .tw\\:focus-visible\\:ring-destructive\\/20:focus-visible {
    --tw-ring-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:focus-visible\\:ring-destructive\\/20:focus-visible {
      --tw-ring-color: color-mix(in oklab, var(--destructive) 20%, transparent);
    }
  }

  .tw\\:focus-visible\\:ring-ring:focus-visible, .tw\\:focus-visible\\:ring-ring\\/50:focus-visible {
    --tw-ring-color: var(--ring);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:focus-visible\\:ring-ring\\/50:focus-visible {
      --tw-ring-color: color-mix(in oklab, var(--ring) 50%, transparent);
    }
  }

  .tw\\:focus-visible\\:ring-slate-400:focus-visible {
    --tw-ring-color: var(--tw-color-slate-400);
  }

  .tw\\:focus-visible\\:ring-offset-2:focus-visible {
    --tw-ring-offset-width: 2px;
    --tw-ring-offset-shadow: var(--tw-ring-inset, ) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  }

  .tw\\:focus-visible\\:outline-hidden:focus-visible {
    --tw-outline-style: none;
    outline-style: none;
  }

  @media (forced-colors: active) {
    .tw\\:focus-visible\\:outline-hidden:focus-visible {
      outline-offset: 2px;
      outline: 2px solid #0000;
    }
  }

  .tw\\:focus-visible\\:outline-1:focus-visible {
    outline-style: var(--tw-outline-style);
    outline-width: 1px;
  }

  .tw\\:focus-visible\\:outline-ring:focus-visible {
    outline-color: var(--ring);
  }

  .tw\\:focus-visible\\:outline-none:focus-visible {
    --tw-outline-style: none;
    outline-style: none;
  }

  .tw\\:focus-visible\\:ring-inset:focus-visible {
    --tw-ring-inset: inset;
  }

  :is(.tw\\:\\*\\:focus-visible\\:relative > *):focus-visible {
    position: relative;
  }

  :is(.tw\\:\\*\\:focus-visible\\:z-10 > *):focus-visible {
    z-index: 10;
  }

  .tw\\:active\\:bg-sidebar-accent:active {
    background-color: var(--sidebar-accent);
  }

  .tw\\:active\\:text-sidebar-accent-foreground:active {
    color: var(--sidebar-accent-foreground);
  }

  .tw\\:active\\:ring-3:active {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(3px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:active\\:not-aria-\\[haspopup\\]\\:translate-y-px:active:not([aria-haspopup]) {
    --tw-translate-y: 1px;
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:active\\:not-aria-\\[haspopup\\]\\:transform-\\[translateY\\(1px\\)\\]:active:not([aria-haspopup]) {
    transform: translateY(1px);
  }

  .tw\\:disabled\\:pointer-events-none:disabled {
    pointer-events: none;
  }

  .tw\\:disabled\\:cursor-not-allowed:disabled {
    cursor: not-allowed;
  }

  .tw\\:disabled\\:bg-input\\/50:disabled {
    background-color: var(--input);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:disabled\\:bg-input\\/50:disabled {
      background-color: color-mix(in oklab, var(--input) 50%, transparent);
    }
  }

  .tw\\:disabled\\:bg-transparent:disabled {
    background-color: #0000;
  }

  .tw\\:disabled\\:opacity-50:disabled {
    opacity: .5;
  }

  :where([data-side="bottom"]) .tw\\:in-data-\\[side\\=bottom\\]\\:translate-y-\\[calc\\(-50\\%-1px\\)\\] {
    --tw-translate-y: calc(-50% - 1px);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  :where([data-side="bottom"]) .tw\\:in-data-\\[side\\=bottom\\]\\:\\[clip-path\\:polygon\\(100\\%_0\\,100\\%_100\\%\\,0_100\\%\\)\\] {
    clip-path: polygon(100% 0, 100% 100%, 0 100%);
  }

  :where([data-side="primary"]) .tw\\:in-data-\\[side\\=primary\\]\\:cursor-w-resize {
    cursor: w-resize;
  }

  :where([data-side="secondary"]) .tw\\:in-data-\\[side\\=secondary\\]\\:cursor-e-resize {
    cursor: e-resize;
  }

  :where([data-side="top"]) .tw\\:in-data-\\[side\\=top\\]\\:translate-y-\\[calc\\(-50\\%-1px\\)\\] {
    --tw-translate-y: calc(-50% - 1px);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  :where([data-side="top"]) .tw\\:in-data-\\[side\\=top\\]\\:\\[clip-path\\:polygon\\(100\\%_0\\,100\\%_100\\%\\,0_100\\%\\)\\] {
    clip-path: polygon(100% 0, 100% 100%, 0 100%);
  }

  :where([data-slot="button-group"]) .tw\\:in-data-\\[slot\\=button-group\\]\\:rounded-lg {
    border-radius: var(--radius);
  }

  :where([data-slot="combobox-content"]) .tw\\:in-data-\\[slot\\=combobox-content\\]\\:focus-within\\:border-inherit:focus-within {
    border-color: inherit;
  }

  :where([data-slot="combobox-content"]) .tw\\:in-data-\\[slot\\=combobox-content\\]\\:focus-within\\:ring-0:focus-within {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  :where([data-slot="dialog-content"]) .tw\\:in-data-\\[slot\\=dialog-content\\]\\:rounded-lg\\! {
    border-radius: var(--radius) !important;
  }

  :where([data-slot="tooltip-content"]) .tw\\:in-data-\\[slot\\=tooltip-content\\]\\:bg-background\\/20 {
    background-color: var(--background);
  }

  @supports (color: color-mix(in lab, red, red)) {
    :where([data-slot="tooltip-content"]) .tw\\:in-data-\\[slot\\=tooltip-content\\]\\:bg-background\\/20 {
      background-color: color-mix(in oklab, var(--background) 20%, transparent);
    }
  }

  :where([data-slot="tooltip-content"]) .tw\\:in-data-\\[slot\\=tooltip-content\\]\\:text-background {
    color: var(--background);
  }

  :where([data-slot="tooltip-content"]) .tw\\:in-data-\\[slot\\=tooltip-content\\]\\:text-destructive {
    color: var(--destructive);
  }

  .tw\\:has-disabled\\:bg-input\\/50:has(:disabled) {
    background-color: var(--input);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:has-disabled\\:bg-input\\/50:has(:disabled) {
      background-color: color-mix(in oklab, var(--input) 50%, transparent);
    }
  }

  .tw\\:has-disabled\\:opacity-50:has(:disabled) {
    opacity: .5;
  }

  .tw\\:has-aria-expanded\\:bg-muted\\/50:has([aria-expanded="true"]) {
    background-color: var(--muted);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:has-aria-expanded\\:bg-muted\\/50:has([aria-expanded="true"]) {
      background-color: color-mix(in oklab, var(--muted) 50%, transparent);
    }
  }

  .tw\\:has-data-\\[icon\\=inline-end\\]\\:pe-1:has([data-icon="inline-end"]) {
    padding-inline-end: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:has-data-\\[icon\\=inline-end\\]\\:pe-1\\.5:has([data-icon="inline-end"]) {
    padding-inline-end: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:has-data-\\[icon\\=inline-end\\]\\:pe-2:has([data-icon="inline-end"]) {
    padding-inline-end: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:group-data-\\[spacing\\=0\\]\\/toggle-group\\:has-data-\\[icon\\=inline-end\\]\\:pe-1\\.5:is(:where(.tw\\:group\\/toggle-group)[data-spacing="0"] *):has([data-icon="inline-end"]) {
    padding-inline-end: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:has-data-\\[icon\\=inline-start\\]\\:ps-1:has([data-icon="inline-start"]) {
    padding-inline-start: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:has-data-\\[icon\\=inline-start\\]\\:ps-1\\.5:has([data-icon="inline-start"]) {
    padding-inline-start: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:has-data-\\[icon\\=inline-start\\]\\:ps-2:has([data-icon="inline-start"]) {
    padding-inline-start: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:group-data-\\[spacing\\=0\\]\\/toggle-group\\:has-data-\\[icon\\=inline-start\\]\\:ps-1\\.5:is(:where(.tw\\:group\\/toggle-group)[data-spacing="0"] *):has([data-icon="inline-start"]) {
    padding-inline-start: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:has-data-\\[slot\\=alert-action\\]\\:relative:has([data-slot="alert-action"]) {
    position: relative;
  }

  .tw\\:has-data-\\[slot\\=alert-action\\]\\:pe-18:has([data-slot="alert-action"]) {
    padding-inline-end: calc(calc(var(--spacing)) * 18);
  }

  .tw\\:has-data-\\[slot\\=card-action\\]\\:grid-cols-\\[1fr_auto\\]:has([data-slot="card-action"]) {
    grid-template-columns: 1fr auto;
  }

  .tw\\:has-data-\\[slot\\=card-description\\]\\:grid-rows-\\[auto_auto\\]:has([data-slot="card-description"]) {
    grid-template-rows: auto auto;
  }

  .tw\\:has-data-\\[slot\\=card-footer\\]\\:pb-0:has([data-slot="card-footer"]) {
    padding-bottom: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:has-data-\\[slot\\=kbd\\]\\:pe-0:has([data-slot="kbd"]) {
    padding-inline-end: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:has-data-\\[slot\\=kbd\\]\\:pe-1\\.5:has([data-slot="kbd"]) {
    padding-inline-end: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:has-data-\\[variant\\=inset\\]\\:bg-sidebar:has([data-variant="inset"]) {
    background-color: var(--sidebar);
  }

  .tw\\:has-\\[\\[data-slot\\=input-group-control\\]\\:focus-visible\\]\\:border-ring:has([data-slot="input-group-control"]:focus-visible) {
    border-color: var(--ring);
  }

  .tw\\:has-\\[\\[data-slot\\=input-group-control\\]\\:focus-visible\\]\\:ring-3:has([data-slot="input-group-control"]:focus-visible) {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(3px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:has-\\[\\[data-slot\\=input-group-control\\]\\:focus-visible\\]\\:ring-ring\\/50:has([data-slot="input-group-control"]:focus-visible) {
    --tw-ring-color: var(--ring);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:has-\\[\\[data-slot\\=input-group-control\\]\\:focus-visible\\]\\:ring-ring\\/50:has([data-slot="input-group-control"]:focus-visible) {
      --tw-ring-color: color-mix(in oklab, var(--ring) 50%, transparent);
    }
  }

  .tw\\:has-\\[\\[data-slot\\]\\[aria-invalid\\=true\\]\\]\\:border-destructive:has([data-slot][aria-invalid="true"]) {
    border-color: var(--destructive);
  }

  .tw\\:has-\\[\\[data-slot\\]\\[aria-invalid\\=true\\]\\]\\:ring-3:has([data-slot][aria-invalid="true"]) {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(3px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:has-\\[\\[data-slot\\]\\[aria-invalid\\=true\\]\\]\\:ring-destructive\\/20:has([data-slot][aria-invalid="true"]) {
    --tw-ring-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:has-\\[\\[data-slot\\]\\[aria-invalid\\=true\\]\\]\\:ring-destructive\\/20:has([data-slot][aria-invalid="true"]) {
      --tw-ring-color: color-mix(in oklab, var(--destructive) 20%, transparent);
    }
  }

  .tw\\:has-\\[\\>\\[data-align\\=block-end\\]\\]\\:h-auto:has( > [data-align="block-end"]) {
    height: auto;
  }

  .tw\\:has-\\[\\>\\[data-align\\=block-end\\]\\]\\:flex-col:has( > [data-align="block-end"]) {
    flex-direction: column;
  }

  .tw\\:has-\\[\\>\\[data-align\\=block-start\\]\\]\\:h-auto:has( > [data-align="block-start"]) {
    height: auto;
  }

  .tw\\:has-\\[\\>\\[data-align\\=block-start\\]\\]\\:flex-col:has( > [data-align="block-start"]) {
    flex-direction: column;
  }

  .tw\\:has-\\[\\>\\[data-slot\\=button-group\\]\\]\\:gap-2:has( > [data-slot="button-group"]) {
    gap: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:has-\\[\\>button\\]\\:ms-\\[-0\\.3rem\\]:has( > button) {
    margin-inline-start: -.3rem;
  }

  .tw\\:has-\\[\\>button\\]\\:me-\\[-0\\.3rem\\]:has( > button) {
    margin-inline-end: -.3rem;
  }

  .tw\\:has-\\[\\>img\\]\\:grid-cols-\\[auto_1fr\\]:has( > img) {
    grid-template-columns: auto 1fr;
  }

  .tw\\:has-\\[\\>img\\]\\:gap-x-2:has( > img) {
    column-gap: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:has-\\[\\>img\\:first-child\\]\\:pt-0:has( > img:first-child) {
    padding-top: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:has-\\[\\>kbd\\]\\:ms-\\[-0\\.15rem\\]:has( > kbd) {
    margin-inline-start: -.15rem;
  }

  .tw\\:has-\\[\\>kbd\\]\\:me-\\[-0\\.15rem\\]:has( > kbd) {
    margin-inline-end: -.15rem;
  }

  .tw\\:has-\\[\\>svg\\]\\:grid-cols-\\[auto_1fr\\]:has( > svg) {
    grid-template-columns: auto 1fr;
  }

  .tw\\:has-\\[\\>svg\\]\\:gap-x-2:has( > svg) {
    column-gap: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:has-\\[\\>svg\\]\\:p-0:has( > svg) {
    padding: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:has-\\[\\>textarea\\]\\:h-auto:has( > textarea) {
    height: auto;
  }

  .tw\\:aria-disabled\\:pointer-events-none[aria-disabled="true"] {
    pointer-events: none;
  }

  .tw\\:aria-disabled\\:cursor-default[aria-disabled="true"] {
    cursor: default;
  }

  .tw\\:aria-disabled\\:opacity-50[aria-disabled="true"] {
    opacity: .5;
  }

  @media (hover: hover) {
    .tw\\:aria-disabled\\:hover\\:bg-transparent\\![aria-disabled="true"]:hover {
      background-color: #0000 !important;
    }

    .tw\\:aria-disabled\\:hover\\:text-inherit\\![aria-disabled="true"]:hover {
      color: inherit !important;
    }
  }

  .tw\\:aria-disabled\\:active\\:transform-none\\![aria-disabled="true"]:active {
    transform: none !important;
  }

  .tw\\:aria-expanded\\:bg-muted[aria-expanded="true"] {
    background-color: var(--muted);
  }

  .tw\\:aria-expanded\\:bg-secondary[aria-expanded="true"] {
    background-color: var(--secondary);
  }

  .tw\\:aria-expanded\\:text-foreground[aria-expanded="true"] {
    color: var(--foreground);
  }

  .tw\\:aria-expanded\\:text-secondary-foreground[aria-expanded="true"] {
    color: var(--secondary-foreground);
  }

  .tw\\:aria-expanded\\:opacity-100[aria-expanded="true"] {
    opacity: 1;
  }

  .tw\\:aria-invalid\\:border-destructive[aria-invalid="true"] {
    border-color: var(--destructive);
  }

  .tw\\:aria-invalid\\:ring-0[aria-invalid="true"] {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:aria-invalid\\:ring-3[aria-invalid="true"] {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(3px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:aria-invalid\\:ring-destructive\\/20[aria-invalid="true"] {
    --tw-ring-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:aria-invalid\\:ring-destructive\\/20[aria-invalid="true"] {
      --tw-ring-color: color-mix(in oklab, var(--destructive) 20%, transparent);
    }
  }

  .tw\\:aria-invalid\\:aria-checked\\:border-primary[aria-invalid="true"][aria-checked="true"] {
    border-color: var(--primary);
  }

  .tw\\:aria-pressed\\:bg-muted[aria-pressed="true"] {
    background-color: var(--muted);
  }

  .tw\\:aria-\\[orientation\\=horizontal\\]\\:h-px[aria-orientation="horizontal"] {
    height: 1px;
  }

  .tw\\:aria-\\[orientation\\=horizontal\\]\\:w-full[aria-orientation="horizontal"] {
    width: 100%;
  }

  .tw\\:aria-\\[orientation\\=horizontal\\]\\:after\\:start-0[aria-orientation="horizontal"]:after {
    content: var(--tw-content);
    inset-inline-start: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:aria-\\[orientation\\=horizontal\\]\\:after\\:h-1[aria-orientation="horizontal"]:after {
    content: var(--tw-content);
    height: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:aria-\\[orientation\\=horizontal\\]\\:after\\:w-full[aria-orientation="horizontal"]:after {
    content: var(--tw-content);
    width: 100%;
  }

  .tw\\:aria-\\[orientation\\=horizontal\\]\\:after\\:translate-x-0[aria-orientation="horizontal"]:after {
    content: var(--tw-content);
    --tw-translate-x: calc(calc(var(--spacing)) * 0);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:aria-\\[orientation\\=horizontal\\]\\:after\\:-translate-y-1\\/2[aria-orientation="horizontal"]:after {
    content: var(--tw-content);
    --tw-translate-y: calc(calc(1 / 2 * 100%) * -1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:aria-\\[orientation\\=vertical\\]\\:flex-col[aria-orientation="vertical"] {
    flex-direction: column;
  }

  .tw\\:data-inset\\:ps-7[data-inset] {
    padding-inline-start: calc(calc(var(--spacing)) * 7);
  }

  .tw\\:data-placeholder\\:text-muted-foreground[data-placeholder] {
    color: var(--muted-foreground);
  }

  .tw\\:data-quiet-focus\\:focus-visible\\:border-transparent[data-quiet-focus]:focus-visible {
    border-color: #0000;
  }

  .tw\\:data-quiet-focus\\:focus-visible\\:ring-0[data-quiet-focus]:focus-visible {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:data-quiet-focus\\:focus-visible\\:outline-none[data-quiet-focus]:focus-visible {
    --tw-outline-style: none;
    outline-style: none;
  }

  .tw\\:data-\\[align-trigger\\=false\\]\\:min-w-36[data-align-trigger="false"] {
    min-width: calc(calc(var(--spacing)) * 36);
  }

  .tw\\:data-\\[align-trigger\\=true\\]\\:min-w-\\(--radix-select-trigger-width\\)[data-align-trigger="true"] {
    min-width: var(--radix-select-trigger-width);
  }

  .tw\\:data-\\[align-trigger\\=true\\]\\:animate-none[data-align-trigger="true"] {
    animation: none;
  }

  .tw\\:data-\\[disabled\\=true\\]\\:pointer-events-auto[data-disabled="true"] {
    pointer-events: auto;
  }

  .tw\\:data-\\[disabled\\=true\\]\\:pointer-events-none[data-disabled="true"] {
    pointer-events: none;
  }

  .tw\\:data-\\[disabled\\=true\\]\\:cursor-not-allowed[data-disabled="true"] {
    cursor: not-allowed;
  }

  .tw\\:data-\\[disabled\\=true\\]\\:opacity-50[data-disabled="true"] {
    opacity: .5;
  }

  .tw\\:data-\\[position\\=popper\\]\\:h-\\(--radix-select-trigger-height\\)[data-position="popper"] {
    height: var(--radix-select-trigger-height);
  }

  .tw\\:data-\\[position\\=popper\\]\\:w-full[data-position="popper"] {
    width: 100%;
  }

  .tw\\:data-\\[position\\=popper\\]\\:min-w-\\(--radix-select-trigger-width\\)[data-position="popper"] {
    min-width: var(--radix-select-trigger-width);
  }

  .tw\\:data-\\[side\\=bottom\\]\\:translate-y-1[data-side="bottom"] {
    --tw-translate-y: calc(calc(var(--spacing)) * 1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:data-\\[side\\=bottom\\]\\:slide-in-from-top-2[data-side="bottom"] {
    --tw-enter-translate-y: calc(2*var(--spacing)*-1);
  }

  .tw\\:data-\\[side\\=left\\]\\:-translate-x-1[data-side="left"] {
    --tw-translate-x: calc(calc(var(--spacing)) * -1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:data-\\[side\\=left\\]\\:slide-in-from-right-2[data-side="left"] {
    --tw-enter-translate-x: calc(2*var(--spacing));
  }

  .tw\\:data-\\[side\\=right\\]\\:translate-x-1[data-side="right"] {
    --tw-translate-x: calc(calc(var(--spacing)) * 1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:data-\\[side\\=right\\]\\:slide-in-from-left-2[data-side="right"] {
    --tw-enter-translate-x: calc(2*var(--spacing)*-1);
  }

  .tw\\:data-\\[side\\=top\\]\\:-translate-y-1[data-side="top"] {
    --tw-translate-y: calc(calc(var(--spacing)) * -1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:data-\\[side\\=top\\]\\:slide-in-from-bottom-2[data-side="top"] {
    --tw-enter-translate-y: calc(2*var(--spacing));
  }

  .tw\\:data-\\[size\\=default\\]\\:h-8[data-size="default"] {
    height: calc(calc(var(--spacing)) * 8);
  }

  .tw\\:data-\\[size\\=default\\]\\:h-\\[18\\.4px\\][data-size="default"] {
    height: 18.4px;
  }

  .tw\\:data-\\[size\\=default\\]\\:w-\\[32px\\][data-size="default"] {
    width: 32px;
  }

  .tw\\:data-\\[size\\=lg\\]\\:size-10[data-size="lg"] {
    width: calc(calc(var(--spacing)) * 10);
    height: calc(calc(var(--spacing)) * 10);
  }

  .tw\\:data-\\[size\\=md\\]\\:text-sm[data-size="md"] {
    font-size: var(--tw-text-sm);
    line-height: var(--tw-leading, var(--tw-text-sm--line-height));
  }

  .tw\\:data-\\[size\\=sm\\]\\:size-6[data-size="sm"] {
    width: calc(calc(var(--spacing)) * 6);
    height: calc(calc(var(--spacing)) * 6);
  }

  .tw\\:data-\\[size\\=sm\\]\\:h-7[data-size="sm"] {
    height: calc(calc(var(--spacing)) * 7);
  }

  .tw\\:data-\\[size\\=sm\\]\\:h-\\[14px\\][data-size="sm"] {
    height: 14px;
  }

  .tw\\:data-\\[size\\=sm\\]\\:w-\\[24px\\][data-size="sm"] {
    width: 24px;
  }

  .tw\\:data-\\[size\\=sm\\]\\:gap-3[data-size="sm"] {
    gap: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:data-\\[size\\=sm\\]\\:rounded-\\[min\\(var\\(--tw-radius-md\\)\\,10px\\)\\][data-size="sm"] {
    border-radius: min(var(--tw-radius-md), 10px);
  }

  .tw\\:data-\\[size\\=sm\\]\\:py-3[data-size="sm"] {
    padding-block: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:data-\\[size\\=sm\\]\\:text-xs[data-size="sm"] {
    font-size: var(--tw-text-xs);
    line-height: var(--tw-leading, var(--tw-text-xs--line-height));
  }

  .tw\\:data-\\[size\\=sm\\]\\:has-data-\\[slot\\=card-footer\\]\\:pb-0[data-size="sm"]:has([data-slot="card-footer"]) {
    padding-bottom: calc(calc(var(--spacing)) * 0);
  }

  :is(.tw\\:\\*\\*\\:data-\\[slot\\$\\=-item\\]\\:focus\\:bg-foreground\\/10 *)[data-slot$="-item"]:focus {
    background-color: var(--foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    :is(.tw\\:\\*\\*\\:data-\\[slot\\$\\=-item\\]\\:focus\\:bg-foreground\\/10 *)[data-slot$="-item"]:focus {
      background-color: color-mix(in oklab, var(--foreground) 10%, transparent);
    }
  }

  :is(.tw\\:\\*\\*\\:data-\\[slot\\$\\=-item\\]\\:data-highlighted\\:bg-foreground\\/10 *)[data-slot$="-item"][data-highlighted] {
    background-color: var(--foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    :is(.tw\\:\\*\\*\\:data-\\[slot\\$\\=-item\\]\\:data-highlighted\\:bg-foreground\\/10 *)[data-slot$="-item"][data-highlighted] {
      background-color: color-mix(in oklab, var(--foreground) 10%, transparent);
    }
  }

  :is(.tw\\:\\*\\*\\:data-\\[slot\\$\\=-separator\\]\\:bg-foreground\\/5 *)[data-slot$="-separator"] {
    background-color: var(--foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    :is(.tw\\:\\*\\*\\:data-\\[slot\\$\\=-separator\\]\\:bg-foreground\\/5 *)[data-slot$="-separator"] {
      background-color: color-mix(in oklab, var(--foreground) 5%, transparent);
    }
  }

  :is(.tw\\:\\*\\*\\:data-\\[slot\\$\\=-trigger\\]\\:focus\\:bg-foreground\\/10 *)[data-slot$="-trigger"]:focus {
    background-color: var(--foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    :is(.tw\\:\\*\\*\\:data-\\[slot\\$\\=-trigger\\]\\:focus\\:bg-foreground\\/10 *)[data-slot$="-trigger"]:focus {
      background-color: color-mix(in oklab, var(--foreground) 10%, transparent);
    }
  }

  :is(.tw\\:\\*\\*\\:data-\\[slot\\$\\=-trigger\\]\\:aria-expanded\\:bg-foreground\\/10\\! *)[data-slot$="-trigger"][aria-expanded="true"] {
    background-color: var(--foreground) !important;
  }

  @supports (color: color-mix(in lab, red, red)) {
    :is(.tw\\:\\*\\*\\:data-\\[slot\\$\\=-trigger\\]\\:aria-expanded\\:bg-foreground\\/10\\! *)[data-slot$="-trigger"][aria-expanded="true"] {
      background-color: color-mix(in oklab, var(--foreground) 10%, transparent) !important;
    }
  }

  :is(.tw\\:\\*\\:data-\\[slot\\=alert-description\\]\\:text-destructive\\/90 > *)[data-slot="alert-description"] {
    color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    :is(.tw\\:\\*\\:data-\\[slot\\=alert-description\\]\\:text-destructive\\/90 > *)[data-slot="alert-description"] {
      color: color-mix(in oklab, var(--destructive) 90%, transparent);
    }
  }

  :is(.tw\\:\\*\\:data-\\[slot\\=avatar\\]\\:ring-2 > *)[data-slot="avatar"] {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  :is(.tw\\:\\*\\:data-\\[slot\\=avatar\\]\\:ring-background > *)[data-slot="avatar"] {
    --tw-ring-color: var(--background);
  }

  :is(.tw\\:\\*\\:data-\\[slot\\=input-group-addon\\]\\:ps-2\\! > *)[data-slot="input-group-addon"] {
    padding-inline-start: calc(calc(var(--spacing)) * 2) !important;
  }

  :is(.tw\\:\\*\\*\\:data-\\[slot\\=kbd\\]\\:relative *)[data-slot="kbd"] {
    position: relative;
  }

  :is(.tw\\:\\*\\*\\:data-\\[slot\\=kbd\\]\\:isolate *)[data-slot="kbd"] {
    isolation: isolate;
  }

  :is(.tw\\:\\*\\*\\:data-\\[slot\\=kbd\\]\\:z-50 *)[data-slot="kbd"] {
    z-index: 50;
  }

  :is(.tw\\:\\*\\*\\:data-\\[slot\\=kbd\\]\\:rounded-sm *)[data-slot="kbd"] {
    border-radius: calc(var(--radius) * .6);
  }

  :is(.tw\\:\\*\\:data-\\[slot\\=select-value\\]\\:line-clamp-1 > *)[data-slot="select-value"] {
    -webkit-line-clamp: 1;
    -webkit-box-orient: vertical;
    display: -webkit-box;
    overflow: hidden;
  }

  :is(.tw\\:\\*\\:data-\\[slot\\=select-value\\]\\:flex > *)[data-slot="select-value"] {
    display: flex;
  }

  :is(.tw\\:\\*\\:data-\\[slot\\=select-value\\]\\:flex-1 > *)[data-slot="select-value"] {
    flex: 1;
  }

  :is(.tw\\:\\*\\:data-\\[slot\\=select-value\\]\\:items-center > *)[data-slot="select-value"] {
    align-items: center;
  }

  :is(.tw\\:\\*\\:data-\\[slot\\=select-value\\]\\:gap-1\\.5 > *)[data-slot="select-value"] {
    gap: calc(calc(var(--spacing)) * 1.5);
  }

  :is(.tw\\:\\*\\:data-\\[slot\\=select-value\\]\\:text-start > *)[data-slot="select-value"] {
    text-align: start;
  }

  .tw\\:group-data-horizontal\\/toggle-group\\:data-\\[spacing\\=0\\]\\:first\\:rounded-s-lg:is(:where(.tw\\:group\\/toggle-group):where([data-orientation="horizontal"]) *)[data-spacing="0"]:first-child {
    border-start-start-radius: var(--radius);
    border-end-start-radius: var(--radius);
  }

  .tw\\:group-data-vertical\\/toggle-group\\:data-\\[spacing\\=0\\]\\:first\\:rounded-t-lg:is(:where(.tw\\:group\\/toggle-group):where([data-orientation="vertical"]) *)[data-spacing="0"]:first-child {
    border-top-left-radius: var(--radius);
    border-top-right-radius: var(--radius);
  }

  .tw\\:group-data-horizontal\\/toggle-group\\:data-\\[spacing\\=0\\]\\:last\\:rounded-e-lg:is(:where(.tw\\:group\\/toggle-group):where([data-orientation="horizontal"]) *)[data-spacing="0"]:last-child {
    border-start-end-radius: var(--radius);
    border-end-end-radius: var(--radius);
  }

  .tw\\:group-data-vertical\\/toggle-group\\:data-\\[spacing\\=0\\]\\:last\\:rounded-b-lg:is(:where(.tw\\:group\\/toggle-group):where([data-orientation="vertical"]) *)[data-spacing="0"]:last-child {
    border-bottom-right-radius: var(--radius);
    border-bottom-left-radius: var(--radius);
  }

  .tw\\:data-\\[state\\=active\\]\\:bg-background[data-state="active"] {
    background-color: var(--background);
  }

  .tw\\:data-\\[state\\=active\\]\\:text-foreground[data-state="active"] {
    color: var(--foreground);
  }

  .tw\\:data-\\[state\\=active\\]\\:shadow-sm[data-state="active"] {
    --tw-shadow: 0 1px 3px 0 var(--tw-shadow-color, #0000001a), 0 1px 2px -1px var(--tw-shadow-color, #0000001a);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:data-\\[state\\=closed\\]\\:overflow-hidden[data-state="closed"] {
    overflow: hidden;
  }

  .tw\\:data-\\[state\\=delayed-open\\]\\:animate-in[data-state="delayed-open"] {
    animation: enter var(--tw-animation-duration, var(--tw-duration, .15s))var(--tw-ease, ease)var(--tw-animation-delay, 0s)var(--tw-animation-iteration-count, 1)var(--tw-animation-direction, normal)var(--tw-animation-fill-mode, none);
  }

  .tw\\:data-\\[state\\=delayed-open\\]\\:fade-in-0[data-state="delayed-open"] {
    --tw-enter-opacity: 0;
  }

  .tw\\:data-\\[state\\=delayed-open\\]\\:zoom-in-95[data-state="delayed-open"] {
    --tw-enter-scale: .95;
  }

  .tw\\:data-\\[state\\=on\\]\\:bg-\\[var\\(--inv-soft-approved\\)\\][data-state="on"] {
    background-color: var(--inv-soft-approved);
  }

  .tw\\:data-\\[state\\=on\\]\\:bg-\\[var\\(--inv-soft-unapproved\\)\\][data-state="on"] {
    background-color: var(--inv-soft-unapproved);
  }

  .tw\\:data-\\[state\\=on\\]\\:bg-\\[var\\(--inv-soft-unknown\\)\\][data-state="on"] {
    background-color: var(--inv-soft-unknown);
  }

  .tw\\:data-\\[state\\=on\\]\\:bg-\\[var\\(--inv-vivid-approved\\)\\][data-state="on"] {
    background-color: var(--inv-vivid-approved);
  }

  .tw\\:data-\\[state\\=on\\]\\:bg-\\[var\\(--inv-vivid-unapproved\\)\\][data-state="on"] {
    background-color: var(--inv-vivid-unapproved);
  }

  .tw\\:data-\\[state\\=on\\]\\:bg-\\[var\\(--inv-vivid-unknown\\)\\][data-state="on"] {
    background-color: var(--inv-vivid-unknown);
  }

  .tw\\:data-\\[state\\=on\\]\\:bg-muted[data-state="on"] {
    background-color: var(--muted);
  }

  .tw\\:data-\\[state\\=on\\]\\:text-\\[var\\(--inv-icon-approved\\)\\][data-state="on"] {
    color: var(--inv-icon-approved);
  }

  .tw\\:data-\\[state\\=on\\]\\:text-\\[var\\(--inv-icon-unapproved\\)\\][data-state="on"] {
    color: var(--inv-icon-unapproved);
  }

  .tw\\:data-\\[state\\=on\\]\\:text-\\[var\\(--inv-icon-unknown\\)\\][data-state="on"] {
    color: var(--inv-icon-unknown);
  }

  .tw\\:data-\\[state\\=on\\]\\:text-\\[var\\(--inv-on\\)\\][data-state="on"] {
    color: var(--inv-on);
  }

  .tw\\:data-\\[state\\=on\\]\\:text-foreground[data-state="on"] {
    color: var(--foreground);
  }

  .tw\\:data-\\[state\\=open\\]\\:bg-accent[data-state="open"] {
    background-color: var(--accent);
  }

  .tw\\:data-\\[state\\=open\\]\\:bg-muted[data-state="open"] {
    background-color: var(--muted);
  }

  .tw\\:data-\\[state\\=open\\]\\:text-foreground[data-state="open"] {
    color: var(--foreground);
  }

  .tw\\:data-\\[state\\=selected\\]\\:bg-muted[data-state="selected"] {
    background-color: var(--muted);
  }

  .tw\\:data-\\[variant\\=destructive\\]\\:text-destructive[data-variant="destructive"] {
    color: var(--destructive);
  }

  :is(:is(.tw\\:\\*\\*\\:data-\\[variant\\=destructive\\]\\:\\*\\*\\:text-accent-foreground\\! *)[data-variant="destructive"] *), :is(.tw\\:\\*\\*\\:data-\\[variant\\=destructive\\]\\:text-accent-foreground\\! *)[data-variant="destructive"] {
    color: var(--accent-foreground) !important;
  }

  .tw\\:data-\\[variant\\=destructive\\]\\:focus\\:bg-destructive\\/10[data-variant="destructive"]:focus {
    background-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:data-\\[variant\\=destructive\\]\\:focus\\:bg-destructive\\/10[data-variant="destructive"]:focus {
      background-color: color-mix(in oklab, var(--destructive) 10%, transparent);
    }
  }

  .tw\\:data-\\[variant\\=destructive\\]\\:focus\\:text-destructive[data-variant="destructive"]:focus {
    color: var(--destructive);
  }

  :is(.tw\\:\\*\\*\\:data-\\[variant\\=destructive\\]\\:focus\\:bg-foreground\\/10\\! *)[data-variant="destructive"]:focus {
    background-color: var(--foreground) !important;
  }

  @supports (color: color-mix(in lab, red, red)) {
    :is(.tw\\:\\*\\*\\:data-\\[variant\\=destructive\\]\\:focus\\:bg-foreground\\/10\\! *)[data-variant="destructive"]:focus {
      background-color: color-mix(in oklab, var(--foreground) 10%, transparent) !important;
    }
  }

  .tw\\:data-\\[variant\\=line\\]\\:rounded-none[data-variant="line"] {
    border-radius: 0;
  }

  .tw\\:group-data-horizontal\\/toggle-group\\:data-\\[spacing\\=0\\]\\:data-\\[variant\\=outline\\]\\:border-s-0:is(:where(.tw\\:group\\/toggle-group):where([data-orientation="horizontal"]) *)[data-spacing="0"][data-variant="outline"] {
    border-inline-start-style: var(--tw-border-style);
    border-inline-start-width: 0;
  }

  .tw\\:group-data-vertical\\/toggle-group\\:data-\\[spacing\\=0\\]\\:data-\\[variant\\=outline\\]\\:border-t-0:is(:where(.tw\\:group\\/toggle-group):where([data-orientation="vertical"]) *)[data-spacing="0"][data-variant="outline"] {
    border-top-style: var(--tw-border-style);
    border-top-width: 0;
  }

  .tw\\:group-data-horizontal\\/toggle-group\\:data-\\[spacing\\=0\\]\\:data-\\[variant\\=outline\\]\\:first\\:border-s:is(:where(.tw\\:group\\/toggle-group):where([data-orientation="horizontal"]) *)[data-spacing="0"][data-variant="outline"]:first-child {
    border-inline-start-style: var(--tw-border-style);
    border-inline-start-width: 1px;
  }

  .tw\\:group-data-vertical\\/toggle-group\\:data-\\[spacing\\=0\\]\\:data-\\[variant\\=outline\\]\\:first\\:border-t:is(:where(.tw\\:group\\/toggle-group):where([data-orientation="vertical"]) *)[data-spacing="0"][data-variant="outline"]:first-child {
    border-top-style: var(--tw-border-style);
    border-top-width: 1px;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=bottom\\]\\:inset-x-0[data-vaul-drawer-direction="bottom"] {
    inset-inline: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=bottom\\]\\:bottom-0[data-vaul-drawer-direction="bottom"] {
    bottom: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=bottom\\]\\:mt-24[data-vaul-drawer-direction="bottom"] {
    margin-top: calc(calc(var(--spacing)) * 24);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=bottom\\]\\:max-h-\\[80vh\\][data-vaul-drawer-direction="bottom"] {
    max-height: 80vh;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=bottom\\]\\:rounded-t-xl[data-vaul-drawer-direction="bottom"] {
    border-top-left-radius: calc(var(--radius) * 1.4);
    border-top-right-radius: calc(var(--radius) * 1.4);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=bottom\\]\\:border-t[data-vaul-drawer-direction="bottom"] {
    border-top-style: var(--tw-border-style);
    border-top-width: 1px;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=left\\]\\:inset-y-0[data-vaul-drawer-direction="left"] {
    inset-block: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=left\\]\\:left-0[data-vaul-drawer-direction="left"] {
    left: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=left\\]\\:w-3\\/4[data-vaul-drawer-direction="left"] {
    width: 75%;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=left\\]\\:flex-row[data-vaul-drawer-direction="left"] {
    flex-direction: row;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=left\\]\\:rounded-r-xl[data-vaul-drawer-direction="left"] {
    border-top-right-radius: calc(var(--radius) * 1.4);
    border-bottom-right-radius: calc(var(--radius) * 1.4);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=left\\]\\:border-r[data-vaul-drawer-direction="left"] {
    border-right-style: var(--tw-border-style);
    border-right-width: 1px;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=left\\/right\\]\\:flex-row[data-vaul-drawer-direction="left/right"] {
    flex-direction: row;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=right\\]\\:inset-y-0[data-vaul-drawer-direction="right"] {
    inset-block: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=right\\]\\:right-0[data-vaul-drawer-direction="right"] {
    right: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=right\\]\\:w-3\\/4[data-vaul-drawer-direction="right"] {
    width: 75%;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=right\\]\\:flex-row[data-vaul-drawer-direction="right"] {
    flex-direction: row;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=right\\]\\:rounded-l-xl[data-vaul-drawer-direction="right"] {
    border-top-left-radius: calc(var(--radius) * 1.4);
    border-bottom-left-radius: calc(var(--radius) * 1.4);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=right\\]\\:border-l[data-vaul-drawer-direction="right"] {
    border-left-style: var(--tw-border-style);
    border-left-width: 1px;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=top\\]\\:inset-x-0[data-vaul-drawer-direction="top"] {
    inset-inline: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=top\\]\\:top-0[data-vaul-drawer-direction="top"] {
    top: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=top\\]\\:mb-24[data-vaul-drawer-direction="top"] {
    margin-bottom: calc(calc(var(--spacing)) * 24);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=top\\]\\:max-h-\\[80vh\\][data-vaul-drawer-direction="top"] {
    max-height: 80vh;
  }

  .tw\\:data-\\[vaul-drawer-direction\\=top\\]\\:rounded-b-xl[data-vaul-drawer-direction="top"] {
    border-bottom-right-radius: calc(var(--radius) * 1.4);
    border-bottom-left-radius: calc(var(--radius) * 1.4);
  }

  .tw\\:data-\\[vaul-drawer-direction\\=top\\]\\:border-b[data-vaul-drawer-direction="top"] {
    border-bottom-style: var(--tw-border-style);
    border-bottom-width: 1px;
  }

  @supports ((-webkit-backdrop-filter: var(--tw)) or (backdrop-filter: var(--tw))) {
    .tw\\:supports-backdrop-filter\\:backdrop-blur-xs {
      --tw-backdrop-blur: blur(var(--tw-blur-xs));
      -webkit-backdrop-filter: var(--tw-backdrop-blur, ) var(--tw-backdrop-brightness, ) var(--tw-backdrop-contrast, ) var(--tw-backdrop-grayscale, ) var(--tw-backdrop-hue-rotate, ) var(--tw-backdrop-invert, ) var(--tw-backdrop-opacity, ) var(--tw-backdrop-saturate, ) var(--tw-backdrop-sepia, );
      backdrop-filter: var(--tw-backdrop-blur, ) var(--tw-backdrop-brightness, ) var(--tw-backdrop-contrast, ) var(--tw-backdrop-grayscale, ) var(--tw-backdrop-hue-rotate, ) var(--tw-backdrop-invert, ) var(--tw-backdrop-opacity, ) var(--tw-backdrop-saturate, ) var(--tw-backdrop-sepia, );
    }
  }

  @media (min-width: 40rem) {
    .tw\\:sm\\:flex {
      display: flex;
    }

    .tw\\:sm\\:max-w-sm {
      max-width: var(--tw-container-sm);
    }

    .tw\\:sm\\:flex-row {
      flex-direction: row;
    }

    .tw\\:sm\\:justify-end {
      justify-content: flex-end;
    }

    .tw\\:sm\\:p-8 {
      padding: calc(calc(var(--spacing)) * 8);
    }

    .tw\\:sm\\:text-start {
      text-align: start;
    }

    .tw\\:data-\\[vaul-drawer-direction\\=left\\]\\:sm\\:max-w-sm[data-vaul-drawer-direction="left"], .tw\\:data-\\[vaul-drawer-direction\\=right\\]\\:sm\\:max-w-sm[data-vaul-drawer-direction="right"] {
      max-width: var(--tw-container-sm);
    }
  }

  @media (min-width: 48rem) {
    .tw\\:md\\:block {
      display: block;
    }

    .tw\\:md\\:flex {
      display: flex;
    }

    .tw\\:md\\:grid-cols-2 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .tw\\:md\\:gap-0\\.5 {
      gap: calc(calc(var(--spacing)) * .5);
    }

    .tw\\:md\\:text-start {
      text-align: start;
    }

    .tw\\:md\\:text-sm {
      font-size: var(--tw-text-sm);
      line-height: var(--tw-leading, var(--tw-text-sm--line-height));
    }

    .tw\\:md\\:text-pretty {
      text-wrap: pretty;
    }

    .tw\\:md\\:opacity-0 {
      opacity: 0;
    }

    .tw\\:md\\:peer-data-\\[variant\\=inset\\]\\:m-2:is(:where(.tw\\:peer)[data-variant="inset"] ~ *) {
      margin: calc(calc(var(--spacing)) * 2);
    }

    .tw\\:md\\:peer-data-\\[variant\\=inset\\]\\:ms-0:is(:where(.tw\\:peer)[data-variant="inset"] ~ *) {
      margin-inline-start: calc(calc(var(--spacing)) * 0);
    }

    .tw\\:md\\:peer-data-\\[variant\\=inset\\]\\:rounded-xl:is(:where(.tw\\:peer)[data-variant="inset"] ~ *) {
      border-radius: calc(var(--radius) * 1.4);
    }

    .tw\\:md\\:peer-data-\\[variant\\=inset\\]\\:shadow-sm:is(:where(.tw\\:peer)[data-variant="inset"] ~ *) {
      --tw-shadow: 0 1px 3px 0 var(--tw-shadow-color, #0000001a), 0 1px 2px -1px var(--tw-shadow-color, #0000001a);
      box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
    }

    .tw\\:md\\:peer-data-\\[variant\\=inset\\]\\:peer-data-\\[state\\=collapsed\\]\\:ms-2:is(:where(.tw\\:peer)[data-variant="inset"] ~ *):is(:where(.tw\\:peer)[data-state="collapsed"] ~ *) {
      margin-inline-start: calc(calc(var(--spacing)) * 2);
    }

    .tw\\:md\\:after\\:hidden:after {
      content: var(--tw-content);
      display: none;
    }
  }

  @media (min-width: 64rem) {
    .tw\\:lg\\:flex {
      display: flex;
    }

    .tw\\:lg\\:grid-cols-2 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    :where(.tw\\:lg\\:space-x-8 > :not(:last-child)) {
      --tw-space-x-reverse: 0;
      margin-inline-start: calc(calc(calc(var(--spacing)) * 8) * var(--tw-space-x-reverse));
      margin-inline-end: calc(calc(calc(var(--spacing)) * 8) * calc(1 - var(--tw-space-x-reverse)));
    }

    .tw\\:lg\\:text-5xl {
      font-size: var(--tw-text-5xl);
      line-height: var(--tw-leading, var(--tw-text-5xl--line-height));
    }
  }

  @media (min-width: 48rem) {
    @media (min-width: 64rem) {
      .tw\\:md\\:lg\\:hidden {
        display: none;
      }
    }
  }

  @media (min-width: 80rem) {
    .tw\\:xl\\:auto-cols-fr {
      grid-auto-columns: minmax(0, 1fr);
    }

    .tw\\:xl\\:grid-flow-col {
      grid-auto-flow: column;
    }

    .tw\\:xl\\:grid-cols-2 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .tw\\:xl\\:grid-cols-none {
      grid-template-columns: none;
    }

    .tw\\:xl\\:grid-rows-2 {
      grid-template-rows: repeat(2, minmax(0, 1fr));
    }
  }

  @container search not (min-width: 7rem) {
    .tw\\:\\@max-\\[7rem\\]\\/search\\:hidden {
      display: none;
    }

    .tw\\:\\@max-\\[7rem\\]\\/search\\:ps-3 {
      padding-inline-start: calc(calc(var(--spacing)) * 3);
    }
  }

  @container search not (min-width: 4rem) {
    .tw\\:\\@max-\\[4rem\\]\\/search\\:hidden {
      display: none;
    }

    .tw\\:\\@max-\\[4rem\\]\\/search\\:pe-3 {
      padding-inline-end: calc(calc(var(--spacing)) * 3);
    }
  }

  @container search not (min-width: 3rem) {
    .tw\\:\\@max-\\[3rem\\]\\/search\\:ps-0 {
      padding-inline-start: calc(calc(var(--spacing)) * 0);
    }

    .tw\\:\\@max-\\[3rem\\]\\/search\\:pe-0 {
      padding-inline-end: calc(calc(var(--spacing)) * 0);
    }
  }

  @container (min-width: 24rem) {
    .tw\\:\\@sm\\:basis-auto {
      flex-basis: auto;
    }
  }

  .tw\\:ltr\\:left-2:where(:dir(ltr), [dir="ltr"], [dir="ltr"] *) {
    left: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:ltr\\:-translate-x-1\\/2:where(:dir(ltr), [dir="ltr"], [dir="ltr"] *) {
    --tw-translate-x: calc(calc(1 / 2 * 100%) * -1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:rtl\\:right-2:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *) {
    right: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:rtl\\:flex:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *) {
    display: flex;
  }

  .tw\\:rtl\\:-translate-x-px:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *) {
    --tw-translate-x: -1px;
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:rtl\\:translate-x-1\\/2:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *) {
    --tw-translate-x: calc(1 / 2 * 100%);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:rtl\\:translate-x-px:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *) {
    --tw-translate-x: 1px;
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:rtl\\:after\\:translate-x-1\\/2:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *):after {
    content: var(--tw-content);
    --tw-translate-x: calc(1 / 2 * 100%);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  :where([data-side="primary"]) .tw\\:rtl\\:in-data-\\[side\\=primary\\]\\:cursor-e-resize:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *) {
    cursor: e-resize;
  }

  :where([data-side="secondary"]) .tw\\:rtl\\:in-data-\\[side\\=secondary\\]\\:cursor-w-resize:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *) {
    cursor: w-resize;
  }

  .tw\\:rtl\\:aria-\\[orientation\\=horizontal\\]\\:after\\:-translate-x-0:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)[aria-orientation="horizontal"]:after {
    content: var(--tw-content);
    --tw-translate-x: calc(calc(var(--spacing)) * 0);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:rtl\\:data-\\[side\\=left\\]\\:translate-x-1:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)[data-side="left"] {
    --tw-translate-x: calc(calc(var(--spacing)) * 1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:rtl\\:data-\\[side\\=right\\]\\:-translate-x-1:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *)[data-side="right"] {
    --tw-translate-x: calc(calc(var(--spacing)) * -1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:dark\\:border-input:is(.dark *) {
    border-color: var(--input);
  }

  .tw\\:dark\\:bg-destructive\\/20:is(.dark *) {
    background-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:bg-destructive\\/20:is(.dark *) {
      background-color: color-mix(in oklab, var(--destructive) 20%, transparent);
    }
  }

  .tw\\:dark\\:bg-input\\/30:is(.dark *) {
    background-color: var(--input);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:bg-input\\/30:is(.dark *) {
      background-color: color-mix(in oklab, var(--input) 30%, transparent);
    }
  }

  .tw\\:dark\\:bg-transparent:is(.dark *) {
    background-color: #0000;
  }

  .tw\\:dark\\:text-amber-400:is(.dark *) {
    color: var(--tw-color-amber-400);
  }

  .tw\\:dark\\:text-muted-foreground:is(.dark *) {
    color: var(--muted-foreground);
  }

  .tw\\:dark\\:text-rose-400:is(.dark *) {
    color: var(--tw-color-rose-400);
  }

  .tw\\:dark\\:text-sky-400:is(.dark *) {
    color: var(--tw-color-sky-400);
  }

  .tw\\:dark\\:text-teal-400:is(.dark *) {
    color: var(--tw-color-teal-400);
  }

  .tw\\:dark\\:after\\:mix-blend-lighten:is(.dark *):after {
    content: var(--tw-content);
    mix-blend-mode: lighten;
  }

  @media (hover: hover) {
    .tw\\:dark\\:hover\\:bg-blue-500:is(.dark *):hover {
      background-color: var(--tw-color-blue-500);
    }

    .tw\\:dark\\:hover\\:bg-destructive\\/30:is(.dark *):hover {
      background-color: var(--destructive);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:dark\\:hover\\:bg-destructive\\/30:is(.dark *):hover {
        background-color: color-mix(in oklab, var(--destructive) 30%, transparent);
      }
    }

    .tw\\:dark\\:hover\\:bg-input\\/50:is(.dark *):hover {
      background-color: var(--input);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:dark\\:hover\\:bg-input\\/50:is(.dark *):hover {
        background-color: color-mix(in oklab, var(--input) 50%, transparent);
      }
    }

    .tw\\:dark\\:hover\\:bg-muted\\/50:is(.dark *):hover {
      background-color: var(--muted);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:dark\\:hover\\:bg-muted\\/50:is(.dark *):hover {
        background-color: color-mix(in oklab, var(--muted) 50%, transparent);
      }
    }

    .tw\\:dark\\:hover\\:text-foreground:is(.dark *):hover {
      color: var(--foreground);
    }
  }

  .tw\\:dark\\:focus-visible\\:ring-destructive\\/40:is(.dark *):focus-visible {
    --tw-ring-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:focus-visible\\:ring-destructive\\/40:is(.dark *):focus-visible {
      --tw-ring-color: color-mix(in oklab, var(--destructive) 40%, transparent);
    }
  }

  .tw\\:dark\\:disabled\\:bg-input\\/80:is(.dark *):disabled {
    background-color: var(--input);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:disabled\\:bg-input\\/80:is(.dark *):disabled {
      background-color: color-mix(in oklab, var(--input) 80%, transparent);
    }
  }

  .tw\\:dark\\:disabled\\:bg-transparent:is(.dark *):disabled {
    background-color: #0000;
  }

  :where([data-slot="tooltip-content"]) .tw\\:dark\\:in-data-\\[slot\\=tooltip-content\\]\\:bg-background\\/10:is(.dark *) {
    background-color: var(--background);
  }

  @supports (color: color-mix(in lab, red, red)) {
    :where([data-slot="tooltip-content"]) .tw\\:dark\\:in-data-\\[slot\\=tooltip-content\\]\\:bg-background\\/10:is(.dark *) {
      background-color: color-mix(in oklab, var(--background) 10%, transparent);
    }
  }

  .tw\\:dark\\:has-disabled\\:bg-input\\/80:is(.dark *):has(:disabled) {
    background-color: var(--input);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:has-disabled\\:bg-input\\/80:is(.dark *):has(:disabled) {
      background-color: color-mix(in oklab, var(--input) 80%, transparent);
    }
  }

  .tw\\:dark\\:has-\\[\\[data-slot\\]\\[aria-invalid\\=true\\]\\]\\:ring-destructive\\/40:is(.dark *):has([data-slot][aria-invalid="true"]) {
    --tw-ring-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:has-\\[\\[data-slot\\]\\[aria-invalid\\=true\\]\\]\\:ring-destructive\\/40:is(.dark *):has([data-slot][aria-invalid="true"]) {
      --tw-ring-color: color-mix(in oklab, var(--destructive) 40%, transparent);
    }
  }

  @media (hover: hover) {
    .tw\\:dark\\:aria-disabled\\:hover\\:bg-transparent\\!:is(.dark *)[aria-disabled="true"]:hover {
      background-color: #0000 !important;
    }
  }

  .tw\\:dark\\:aria-invalid\\:border-destructive\\/50:is(.dark *)[aria-invalid="true"] {
    border-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:aria-invalid\\:border-destructive\\/50:is(.dark *)[aria-invalid="true"] {
      border-color: color-mix(in oklab, var(--destructive) 50%, transparent);
    }
  }

  .tw\\:dark\\:aria-invalid\\:ring-destructive\\/40:is(.dark *)[aria-invalid="true"] {
    --tw-ring-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:aria-invalid\\:ring-destructive\\/40:is(.dark *)[aria-invalid="true"] {
      --tw-ring-color: color-mix(in oklab, var(--destructive) 40%, transparent);
    }
  }

  .tw\\:dark\\:data-\\[variant\\=destructive\\]\\:focus\\:bg-destructive\\/20:is(.dark *)[data-variant="destructive"]:focus {
    background-color: var(--destructive);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:data-\\[variant\\=destructive\\]\\:focus\\:bg-destructive\\/20:is(.dark *)[data-variant="destructive"]:focus {
      background-color: color-mix(in oklab, var(--destructive) 20%, transparent);
    }
  }

  .tw\\:data-open\\:animate-in:where([data-state="open"]), .tw\\:data-open\\:animate-in:where([data-open]:not([data-open="false"])) {
    animation: enter var(--tw-animation-duration, var(--tw-duration, .15s))var(--tw-ease, ease)var(--tw-animation-delay, 0s)var(--tw-animation-iteration-count, 1)var(--tw-animation-direction, normal)var(--tw-animation-fill-mode, none);
  }

  .tw\\:data-open\\:bg-accent:where([data-state="open"]), .tw\\:data-open\\:bg-accent:where([data-open]:not([data-open="false"])) {
    background-color: var(--accent);
  }

  .tw\\:data-open\\:text-accent-foreground:where([data-state="open"]), .tw\\:data-open\\:text-accent-foreground:where([data-open]:not([data-open="false"])) {
    color: var(--accent-foreground);
  }

  .tw\\:data-open\\:fade-in-0:where([data-state="open"]), .tw\\:data-open\\:fade-in-0:where([data-open]:not([data-open="false"])) {
    --tw-enter-opacity: 0;
  }

  .tw\\:data-open\\:zoom-in-95:where([data-state="open"]), .tw\\:data-open\\:zoom-in-95:where([data-open]:not([data-open="false"])) {
    --tw-enter-scale: .95;
  }

  @media (hover: hover) {
    :is(.tw\\:data-open\\:hover\\:bg-sidebar-accent:where([data-state="open"]), .tw\\:data-open\\:hover\\:bg-sidebar-accent:where([data-open]:not([data-open="false"]))):hover {
      background-color: var(--sidebar-accent);
    }

    :is(.tw\\:data-open\\:hover\\:text-sidebar-accent-foreground:where([data-state="open"]), .tw\\:data-open\\:hover\\:text-sidebar-accent-foreground:where([data-open]:not([data-open="false"]))):hover {
      color: var(--sidebar-accent-foreground);
    }
  }

  .tw\\:data-closed\\:animate-none\\!:where([data-state="closed"]), .tw\\:data-closed\\:animate-none\\!:where([data-closed]:not([data-closed="false"])) {
    animation: none !important;
  }

  .tw\\:data-closed\\:animate-out:where([data-state="closed"]), .tw\\:data-closed\\:animate-out:where([data-closed]:not([data-closed="false"])) {
    animation: exit var(--tw-animation-duration, var(--tw-duration, .15s))var(--tw-ease, ease)var(--tw-animation-delay, 0s)var(--tw-animation-iteration-count, 1)var(--tw-animation-direction, normal)var(--tw-animation-fill-mode, none);
  }

  .tw\\:data-closed\\:fade-out-0:where([data-state="closed"]), .tw\\:data-closed\\:fade-out-0:where([data-closed]:not([data-closed="false"])) {
    --tw-exit-opacity: 0;
  }

  .tw\\:data-closed\\:zoom-out-95:where([data-state="closed"]), .tw\\:data-closed\\:zoom-out-95:where([data-closed]:not([data-closed="false"])) {
    --tw-exit-scale: .95;
  }

  .tw\\:data-checked\\:border-primary:where([data-state="checked"]), .tw\\:data-checked\\:border-primary:where([data-checked]:not([data-checked="false"])) {
    border-color: var(--primary);
  }

  .tw\\:data-checked\\:bg-primary:where([data-state="checked"]), .tw\\:data-checked\\:bg-primary:where([data-checked]:not([data-checked="false"])) {
    background-color: var(--primary);
  }

  .tw\\:data-checked\\:text-primary-foreground:where([data-state="checked"]), .tw\\:data-checked\\:text-primary-foreground:where([data-checked]:not([data-checked="false"])) {
    color: var(--primary-foreground);
  }

  .tw\\:group-data-\\[size\\=default\\]\\/switch\\:data-checked\\:translate-x-\\[calc\\(100\\%-2px\\)\\]:is(:where(.tw\\:group\\/switch)[data-size="default"] *):where([data-state="checked"]), .tw\\:group-data-\\[size\\=default\\]\\/switch\\:data-checked\\:translate-x-\\[calc\\(100\\%-2px\\)\\]:is(:where(.tw\\:group\\/switch)[data-size="default"] *):where([data-checked]:not([data-checked="false"])), .tw\\:group-data-\\[size\\=sm\\]\\/switch\\:data-checked\\:translate-x-\\[calc\\(100\\%-2px\\)\\]:is(:where(.tw\\:group\\/switch)[data-size="sm"] *):where([data-state="checked"]), .tw\\:group-data-\\[size\\=sm\\]\\/switch\\:data-checked\\:translate-x-\\[calc\\(100\\%-2px\\)\\]:is(:where(.tw\\:group\\/switch)[data-size="sm"] *):where([data-checked]:not([data-checked="false"])) {
    --tw-translate-x: calc(100% - 2px);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:rtl\\:group-data-\\[size\\=default\\]\\/switch\\:data-checked\\:-translate-x-\\[calc\\(100\\%-2px\\)\\]:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *):is(:where(.tw\\:group\\/switch)[data-size="default"] *):where([data-state="checked"]), .tw\\:rtl\\:group-data-\\[size\\=default\\]\\/switch\\:data-checked\\:-translate-x-\\[calc\\(100\\%-2px\\)\\]:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *):is(:where(.tw\\:group\\/switch)[data-size="default"] *):where([data-checked]:not([data-checked="false"])), .tw\\:rtl\\:group-data-\\[size\\=sm\\]\\/switch\\:data-checked\\:-translate-x-\\[calc\\(100\\%-2px\\)\\]:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *):is(:where(.tw\\:group\\/switch)[data-size="sm"] *):where([data-state="checked"]), .tw\\:rtl\\:group-data-\\[size\\=sm\\]\\/switch\\:data-checked\\:-translate-x-\\[calc\\(100\\%-2px\\)\\]:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *):is(:where(.tw\\:group\\/switch)[data-size="sm"] *):where([data-checked]:not([data-checked="false"])) {
    --tw-translate-x: calc(calc(100% - 2px) * -1);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:dark\\:data-checked\\:bg-primary:is(.dark *):where([data-state="checked"]), .tw\\:dark\\:data-checked\\:bg-primary:is(.dark *):where([data-checked]:not([data-checked="false"])) {
    background-color: var(--primary);
  }

  .tw\\:dark\\:data-checked\\:bg-primary-foreground:is(.dark *):where([data-state="checked"]), .tw\\:dark\\:data-checked\\:bg-primary-foreground:is(.dark *):where([data-checked]:not([data-checked="false"])) {
    background-color: var(--primary-foreground);
  }

  .tw\\:data-unchecked\\:bg-input:where([data-state="unchecked"]), .tw\\:data-unchecked\\:bg-input:where([data-unchecked]:not([data-unchecked="false"])) {
    background-color: var(--input);
  }

  .tw\\:group-data-\\[size\\=default\\]\\/switch\\:data-unchecked\\:translate-x-0:is(:where(.tw\\:group\\/switch)[data-size="default"] *):where([data-state="unchecked"]), .tw\\:group-data-\\[size\\=default\\]\\/switch\\:data-unchecked\\:translate-x-0:is(:where(.tw\\:group\\/switch)[data-size="default"] *):where([data-unchecked]:not([data-unchecked="false"])), .tw\\:group-data-\\[size\\=sm\\]\\/switch\\:data-unchecked\\:translate-x-0:is(:where(.tw\\:group\\/switch)[data-size="sm"] *):where([data-state="unchecked"]), .tw\\:group-data-\\[size\\=sm\\]\\/switch\\:data-unchecked\\:translate-x-0:is(:where(.tw\\:group\\/switch)[data-size="sm"] *):where([data-unchecked]:not([data-unchecked="false"])), .tw\\:rtl\\:group-data-\\[size\\=default\\]\\/switch\\:data-unchecked\\:-translate-x-0:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *):is(:where(.tw\\:group\\/switch)[data-size="default"] *):where([data-state="unchecked"]), .tw\\:rtl\\:group-data-\\[size\\=default\\]\\/switch\\:data-unchecked\\:-translate-x-0:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *):is(:where(.tw\\:group\\/switch)[data-size="default"] *):where([data-unchecked]:not([data-unchecked="false"])), .tw\\:rtl\\:group-data-\\[size\\=sm\\]\\/switch\\:data-unchecked\\:-translate-x-0:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *):is(:where(.tw\\:group\\/switch)[data-size="sm"] *):where([data-state="unchecked"]), .tw\\:rtl\\:group-data-\\[size\\=sm\\]\\/switch\\:data-unchecked\\:-translate-x-0:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *):is(:where(.tw\\:group\\/switch)[data-size="sm"] *):where([data-unchecked]:not([data-unchecked="false"])) {
    --tw-translate-x: calc(calc(var(--spacing)) * 0);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  .tw\\:dark\\:data-unchecked\\:bg-foreground:is(.dark *):where([data-state="unchecked"]), .tw\\:dark\\:data-unchecked\\:bg-foreground:is(.dark *):where([data-unchecked]:not([data-unchecked="false"])) {
    background-color: var(--foreground);
  }

  .tw\\:dark\\:data-unchecked\\:bg-input\\/80:is(.dark *):where([data-state="unchecked"]), .tw\\:dark\\:data-unchecked\\:bg-input\\/80:is(.dark *):where([data-unchecked]:not([data-unchecked="false"])) {
    background-color: var(--input);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:data-unchecked\\:bg-input\\/80:is(.dark *):where([data-state="unchecked"]), .tw\\:dark\\:data-unchecked\\:bg-input\\/80:is(.dark *):where([data-unchecked]:not([data-unchecked="false"])) {
      background-color: color-mix(in oklab, var(--input) 80%, transparent);
    }
  }

  .tw\\:data-selected\\:bg-muted:where([data-selected="true"]), .tw\\:data-selected\\:bg-muted\\/50:where([data-selected="true"]) {
    background-color: var(--muted);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:data-selected\\:bg-muted\\/50:where([data-selected="true"]) {
      background-color: color-mix(in oklab, var(--muted) 50%, transparent);
    }
  }

  .tw\\:data-selected\\:bg-primary:where([data-selected="true"]) {
    background-color: var(--primary);
  }

  .tw\\:data-selected\\:bg-transparent:where([data-selected="true"]) {
    background-color: #0000;
  }

  .tw\\:data-selected\\:text-foreground:where([data-selected="true"]) {
    color: var(--foreground);
  }

  .tw\\:data-selected\\:text-inherit:where([data-selected="true"]) {
    color: inherit;
  }

  .tw\\:data-selected\\:text-muted-foreground\\/50:where([data-selected="true"]) {
    color: var(--muted-foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:data-selected\\:text-muted-foreground\\/50:where([data-selected="true"]) {
      color: color-mix(in oklab, var(--muted-foreground) 50%, transparent);
    }
  }

  .tw\\:data-selected\\:text-primary-foreground:where([data-selected="true"]) {
    color: var(--primary-foreground);
  }

  .tw\\:data-selected\\:ring-2:where([data-selected="true"]) {
    --tw-ring-shadow: var(--tw-ring-inset, ) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color, currentcolor);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:data-selected\\:ring-primary-foreground\\/70:where([data-selected="true"]) {
    --tw-ring-color: var(--primary-foreground);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:data-selected\\:ring-primary-foreground\\/70:where([data-selected="true"]) {
      --tw-ring-color: color-mix(in oklab, var(--primary-foreground) 70%, transparent);
    }
  }

  .tw\\:data-selected\\:ring-ring\\/50:where([data-selected="true"]) {
    --tw-ring-color: var(--ring);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:data-selected\\:ring-ring\\/50:where([data-selected="true"]) {
      --tw-ring-color: color-mix(in oklab, var(--ring) 50%, transparent);
    }
  }

  .tw\\:data-selected\\:ring-inset:where([data-selected="true"]) {
    --tw-ring-inset: inset;
  }

  @media (forced-colors: active) {
    .tw\\:forced-colors\\:data-selected\\:outline-2:where([data-selected="true"]) {
      outline-style: var(--tw-outline-style);
      outline-width: 2px;
    }

    .tw\\:forced-colors\\:data-selected\\:-outline-offset-2:where([data-selected="true"]) {
      outline-offset: calc(2px * -1);
    }

    .tw\\:forced-colors\\:data-selected\\:outline-\\[color\\:Highlight\\]:where([data-selected="true"]) {
      outline-color: highlight;
    }
  }

  .tw\\:data-disabled\\:pointer-events-none:where([data-disabled="true"]), .tw\\:data-disabled\\:pointer-events-none:where([data-disabled]:not([data-disabled="false"])) {
    pointer-events: none;
  }

  .tw\\:data-disabled\\:cursor-not-allowed:where([data-disabled="true"]), .tw\\:data-disabled\\:cursor-not-allowed:where([data-disabled]:not([data-disabled="false"])) {
    cursor: not-allowed;
  }

  .tw\\:data-disabled\\:opacity-50:where([data-disabled="true"]), .tw\\:data-disabled\\:opacity-50:where([data-disabled]:not([data-disabled="false"])) {
    opacity: .5;
  }

  .tw\\:data-active\\:bg-background:where([data-state="active"]), .tw\\:data-active\\:bg-background:where([data-active]:not([data-active="false"])) {
    background-color: var(--background);
  }

  .tw\\:data-active\\:bg-sidebar-accent:where([data-state="active"]), .tw\\:data-active\\:bg-sidebar-accent:where([data-active]:not([data-active="false"])) {
    background-color: var(--sidebar-accent);
  }

  .tw\\:data-active\\:font-medium:where([data-state="active"]), .tw\\:data-active\\:font-medium:where([data-active]:not([data-active="false"])) {
    --tw-font-weight: var(--tw-font-weight-medium);
    font-weight: var(--tw-font-weight-medium);
  }

  .tw\\:data-active\\:text-foreground:where([data-state="active"]), .tw\\:data-active\\:text-foreground:where([data-active]:not([data-active="false"])) {
    color: var(--foreground);
  }

  .tw\\:data-active\\:text-sidebar-accent-foreground:where([data-state="active"]), .tw\\:data-active\\:text-sidebar-accent-foreground:where([data-active]:not([data-active="false"])) {
    color: var(--sidebar-accent-foreground);
  }

  .tw\\:group-data-\\[variant\\=default\\]\\/tabs-list\\:data-active\\:shadow-sm:is(:where(.tw\\:group\\/tabs-list)[data-variant="default"] *):where([data-state="active"]), .tw\\:group-data-\\[variant\\=default\\]\\/tabs-list\\:data-active\\:shadow-sm:is(:where(.tw\\:group\\/tabs-list)[data-variant="default"] *):where([data-active]:not([data-active="false"])) {
    --tw-shadow: 0 1px 3px 0 var(--tw-shadow-color, #0000001a), 0 1px 2px -1px var(--tw-shadow-color, #0000001a);
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  .tw\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:data-active\\:bg-transparent:is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *):where([data-state="active"]), .tw\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:data-active\\:bg-transparent:is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *):where([data-active]:not([data-active="false"])) {
    background-color: #0000;
  }

  .tw\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:data-active\\:shadow-none:is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *):where([data-state="active"]), .tw\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:data-active\\:shadow-none:is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *):where([data-active]:not([data-active="false"])) {
    --tw-shadow: 0 0 #0000;
    box-shadow: var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow);
  }

  :is(.tw\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:data-active\\:after\\:opacity-100:is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *):where([data-state="active"]), .tw\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:data-active\\:after\\:opacity-100:is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *):where([data-active]:not([data-active="false"]))):after {
    content: var(--tw-content);
    opacity: 1;
  }

  .tw\\:dark\\:data-active\\:border-input:is(.dark *):where([data-state="active"]), .tw\\:dark\\:data-active\\:border-input:is(.dark *):where([data-active]:not([data-active="false"])) {
    border-color: var(--input);
  }

  .tw\\:dark\\:data-active\\:bg-input\\/30:is(.dark *):where([data-state="active"]), .tw\\:dark\\:data-active\\:bg-input\\/30:is(.dark *):where([data-active]:not([data-active="false"])) {
    background-color: var(--input);
  }

  @supports (color: color-mix(in lab, red, red)) {
    .tw\\:dark\\:data-active\\:bg-input\\/30:is(.dark *):where([data-state="active"]), .tw\\:dark\\:data-active\\:bg-input\\/30:is(.dark *):where([data-active]:not([data-active="false"])) {
      background-color: color-mix(in oklab, var(--input) 30%, transparent);
    }
  }

  .tw\\:dark\\:data-active\\:text-foreground:is(.dark *):where([data-state="active"]), .tw\\:dark\\:data-active\\:text-foreground:is(.dark *):where([data-active]:not([data-active="false"])) {
    color: var(--foreground);
  }

  .tw\\:dark\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:data-active\\:border-transparent:is(.dark *):is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *):where([data-state="active"]), .tw\\:dark\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:data-active\\:border-transparent:is(.dark *):is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *):where([data-active]:not([data-active="false"])) {
    border-color: #0000;
  }

  .tw\\:dark\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:data-active\\:bg-transparent:is(.dark *):is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *):where([data-state="active"]), .tw\\:dark\\:group-data-\\[variant\\=line\\]\\/tabs-list\\:data-active\\:bg-transparent:is(.dark *):is(:where(.tw\\:group\\/tabs-list)[data-variant="line"] *):where([data-active]:not([data-active="false"])) {
    background-color: #0000;
  }

  .tw\\:data-horizontal\\:mx-px:where([data-orientation="horizontal"]) {
    margin-inline: 1px;
  }

  .tw\\:data-horizontal\\:h-1:where([data-orientation="horizontal"]) {
    height: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:data-horizontal\\:h-full:where([data-orientation="horizontal"]) {
    height: 100%;
  }

  .tw\\:data-horizontal\\:h-px:where([data-orientation="horizontal"]) {
    height: 1px;
  }

  .tw\\:data-horizontal\\:w-auto:where([data-orientation="horizontal"]) {
    width: auto;
  }

  .tw\\:data-horizontal\\:w-full:where([data-orientation="horizontal"]) {
    width: 100%;
  }

  .tw\\:data-horizontal\\:flex-col:where([data-orientation="horizontal"]) {
    flex-direction: column;
  }

  .tw\\:data-vertical\\:my-px:where([data-orientation="vertical"]) {
    margin-block: 1px;
  }

  .tw\\:data-vertical\\:h-auto:where([data-orientation="vertical"]) {
    height: auto;
  }

  .tw\\:data-vertical\\:h-full:where([data-orientation="vertical"]) {
    height: 100%;
  }

  .tw\\:data-vertical\\:min-h-40:where([data-orientation="vertical"]) {
    min-height: calc(calc(var(--spacing)) * 40);
  }

  .tw\\:data-vertical\\:w-1:where([data-orientation="vertical"]) {
    width: calc(calc(var(--spacing)) * 1);
  }

  .tw\\:data-vertical\\:w-auto:where([data-orientation="vertical"]) {
    width: auto;
  }

  .tw\\:data-vertical\\:w-full:where([data-orientation="vertical"]) {
    width: 100%;
  }

  .tw\\:data-vertical\\:w-px:where([data-orientation="vertical"]) {
    width: 1px;
  }

  .tw\\:data-vertical\\:flex-col:where([data-orientation="vertical"]) {
    flex-direction: column;
  }

  .tw\\:data-vertical\\:items-stretch:where([data-orientation="vertical"]) {
    align-items: stretch;
  }

  .tw\\:data-vertical\\:self-stretch:where([data-orientation="vertical"]) {
    align-self: stretch;
  }

  .tw\\:\\[\\&_\\[data-lexical-editor\\=\\"true\\"\\]\\>blockquote\\]\\:mt-0 [data-lexical-editor="true"] > blockquote {
    margin-top: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:\\[\\&_\\[data-lexical-editor\\=\\"true\\"\\]\\>blockquote\\]\\:border-s-0 [data-lexical-editor="true"] > blockquote {
    border-inline-start-style: var(--tw-border-style);
    border-inline-start-width: 0;
  }

  .tw\\:\\[\\&_\\[data-lexical-editor\\=\\"true\\"\\]\\>blockquote\\]\\:ps-0 [data-lexical-editor="true"] > blockquote {
    padding-inline-start: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:\\[\\&_\\[data-lexical-editor\\=\\"true\\"\\]\\>blockquote\\]\\:font-normal [data-lexical-editor="true"] > blockquote {
    --tw-font-weight: var(--tw-font-weight-normal);
    font-weight: var(--tw-font-weight-normal);
  }

  .tw\\:\\[\\&_\\[data-lexical-editor\\=\\"true\\"\\]\\>blockquote\\]\\:text-foreground [data-lexical-editor="true"] > blockquote {
    color: var(--foreground);
  }

  .tw\\:\\[\\&_\\[data-lexical-editor\\=\\"true\\"\\]\\>blockquote\\]\\:not-italic [data-lexical-editor="true"] > blockquote {
    font-style: normal;
  }

  .tw\\:\\[\\&_a\\]\\:underline a {
    text-decoration-line: underline;
  }

  .tw\\:\\[\\&_a\\]\\:underline-offset-3 a {
    text-underline-offset: 3px;
  }

  @media (hover: hover) {
    .tw\\:\\[\\&_a\\]\\:hover\\:text-foreground a:hover {
      color: var(--foreground);
    }
  }

  .tw\\:\\[\\&_p\\]\\:my-0 p {
    margin-block: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:\\[\\&_p\\:not\\(\\:last-child\\)\\]\\:mb-4 p:not(:last-child) {
    margin-bottom: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:\\[\\&_s\\]\\:text-destructive s {
    color: var(--destructive);
  }

  .tw\\:\\[\\&_s\\]\\:line-through s {
    text-decoration-line: line-through;
  }

  .tw\\:\\[\\&_svg\\]\\:pointer-events-none svg {
    pointer-events: none;
  }

  .tw\\:\\[\\&_svg\\]\\:size-4 svg {
    width: calc(calc(var(--spacing)) * 4);
    height: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:\\[\\&_svg\\]\\:shrink-0 svg {
    flex-shrink: 0;
  }

  .tw\\:\\[\\&_svg\\:not\\(\\[class\\*\\=size-\\]\\)\\]\\:size-3 svg:not([class*="size-"]) {
    width: calc(calc(var(--spacing)) * 3);
    height: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:\\[\\&_svg\\:not\\(\\[class\\*\\=size-\\]\\)\\]\\:size-3\\.5 svg:not([class*="size-"]) {
    width: calc(calc(var(--spacing)) * 3.5);
    height: calc(calc(var(--spacing)) * 3.5);
  }

  .tw\\:\\[\\&_svg\\:not\\(\\[class\\*\\=size-\\]\\)\\]\\:size-4 svg:not([class*="size-"]) {
    width: calc(calc(var(--spacing)) * 4);
    height: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:\\[\\&_tr\\]\\:border-b tr {
    border-bottom-style: var(--tw-border-style);
    border-bottom-width: 1px;
  }

  .tw\\:\\[\\&_tr\\:last-child\\]\\:border-0 tr:last-child {
    border-style: var(--tw-border-style);
    border-width: 0;
  }

  .tw\\:\\[\\&_u\\]\\:font-semibold u {
    --tw-font-weight: var(--tw-font-weight-semibold);
    font-weight: var(--tw-font-weight-semibold);
  }

  .tw\\:\\[\\&_u\\]\\:text-success-foreground u {
    color: var(--success-foreground);
  }

  .tw\\:\\[\\&_u\\]\\:no-underline u {
    text-decoration-line: none;
  }

  .tw\\:\\[\\&\\:has\\(\\[role\\=checkbox\\]\\)\\]\\:pe-0:has([role="checkbox"]) {
    padding-inline-end: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:\\[\\.border-b\\]\\:pb-2.border-b {
    padding-bottom: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:\\[\\.border-b\\]\\:pb-4.border-b {
    padding-bottom: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:group-data-\\[size\\=sm\\]\\/card\\:\\[\\.border-b\\]\\:pb-3:is(:where(.tw\\:group\\/card)[data-size="sm"] *).border-b {
    padding-bottom: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:\\[\\.border-t\\]\\:pt-2.border-t {
    padding-top: calc(calc(var(--spacing)) * 2);
  }

  :is(.tw\\:\\*\\*\\:\\[\\[cmdk-group-heading\\]\\]\\:px-2 *)[cmdk-group-heading] {
    padding-inline: calc(calc(var(--spacing)) * 2);
  }

  :is(.tw\\:\\*\\*\\:\\[\\[cmdk-group-heading\\]\\]\\:py-1\\.5 *)[cmdk-group-heading] {
    padding-block: calc(calc(var(--spacing)) * 1.5);
  }

  :is(.tw\\:\\*\\*\\:\\[\\[cmdk-group-heading\\]\\]\\:text-xs *)[cmdk-group-heading] {
    font-size: var(--tw-text-xs);
    line-height: var(--tw-leading, var(--tw-text-xs--line-height));
  }

  :is(.tw\\:\\*\\*\\:\\[\\[cmdk-group-heading\\]\\]\\:font-medium *)[cmdk-group-heading] {
    --tw-font-weight: var(--tw-font-weight-medium);
    font-weight: var(--tw-font-weight-medium);
  }

  :is(.tw\\:\\*\\*\\:\\[\\[cmdk-group-heading\\]\\]\\:text-muted-foreground *)[cmdk-group-heading] {
    color: var(--muted-foreground);
  }

  :is(.tw\\:\\*\\:\\[a\\]\\:underline > *):is(a) {
    text-decoration-line: underline;
  }

  :is(.tw\\:\\*\\:\\[a\\]\\:underline-offset-3 > *):is(a) {
    text-underline-offset: 3px;
  }

  @media (hover: hover) {
    .tw\\:\\[a\\]\\:hover\\:bg-destructive\\/20:is(a):hover {
      background-color: var(--destructive);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:\\[a\\]\\:hover\\:bg-destructive\\/20:is(a):hover {
        background-color: color-mix(in oklab, var(--destructive) 20%, transparent);
      }
    }

    .tw\\:\\[a\\]\\:hover\\:bg-muted:is(a):hover {
      background-color: var(--muted);
    }

    .tw\\:\\[a\\]\\:hover\\:bg-primary\\/80:is(a):hover {
      background-color: var(--primary);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:\\[a\\]\\:hover\\:bg-primary\\/80:is(a):hover {
        background-color: color-mix(in oklab, var(--primary) 80%, transparent);
      }
    }

    .tw\\:\\[a\\]\\:hover\\:bg-secondary\\/80:is(a):hover {
      background-color: var(--secondary);
    }

    @supports (color: color-mix(in lab, red, red)) {
      .tw\\:\\[a\\]\\:hover\\:bg-secondary\\/80:is(a):hover {
        background-color: color-mix(in oklab, var(--secondary) 80%, transparent);
      }
    }

    .tw\\:\\[a\\]\\:hover\\:text-muted-foreground:is(a):hover {
      color: var(--muted-foreground);
    }

    :is(.tw\\:\\*\\:\\[a\\]\\:hover\\:text-foreground > *):is(a):hover {
      color: var(--foreground);
    }
  }

  :is(.tw\\:\\*\\:\\[img\\]\\:row-span-2 > *):is(img) {
    grid-row: span 2 / span 2;
  }

  :is(.tw\\:\\*\\:\\[img\\]\\:translate-y-0\\.5 > *):is(img) {
    --tw-translate-y: calc(calc(var(--spacing)) * .5);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  :is(.tw\\:\\*\\:\\[img\\]\\:text-current > *):is(img) {
    color: currentColor;
  }

  :is(.tw\\:\\*\\:\\[img\\:first-child\\]\\:rounded-t-xl > *):is(img:first-child) {
    border-top-left-radius: calc(var(--radius) * 1.4);
    border-top-right-radius: calc(var(--radius) * 1.4);
  }

  :is(.tw\\:\\*\\:\\[img\\:last-child\\]\\:rounded-b-xl > *):is(img:last-child) {
    border-bottom-right-radius: calc(var(--radius) * 1.4);
    border-bottom-left-radius: calc(var(--radius) * 1.4);
  }

  :is(.tw\\:\\*\\:\\[img\\:not\\(\\[class\\*\\=size-\\]\\)\\]\\:size-4 > *):is(img:not([class*="size-"])) {
    width: calc(calc(var(--spacing)) * 4);
    height: calc(calc(var(--spacing)) * 4);
  }

  :is(.tw\\:\\*\\:\\[span\\]\\:last\\:flex > *):is(span):last-child {
    display: flex;
  }

  :is(.tw\\:\\*\\:\\[span\\]\\:last\\:items-center > *):is(span):last-child {
    align-items: center;
  }

  :is(.tw\\:\\*\\:\\[span\\]\\:last\\:gap-2 > *):is(span):last-child {
    gap: calc(calc(var(--spacing)) * 2);
  }

  :is(.tw\\:\\*\\:\\[svg\\]\\:row-span-2 > *):is(svg) {
    grid-row: span 2 / span 2;
  }

  :is(.tw\\:\\*\\:\\[svg\\]\\:translate-y-0\\.5 > *):is(svg) {
    --tw-translate-y: calc(calc(var(--spacing)) * .5);
    translate: var(--tw-translate-x) var(--tw-translate-y);
  }

  :is(.tw\\:\\*\\:\\[svg\\]\\:text-current > *):is(svg) {
    color: currentColor;
  }

  :is(.tw\\:focus\\:\\*\\:\\[svg\\]\\:text-accent-foreground:focus > *):is(svg) {
    color: var(--accent-foreground);
  }

  :is(.tw\\:data-\\[variant\\=destructive\\]\\:\\*\\:\\[svg\\]\\:text-destructive[data-variant="destructive"] > *):is(svg) {
    color: var(--destructive);
  }

  :is(.tw\\:data-\\[variant\\=destructive\\]\\:\\*\\:\\[svg\\]\\:text-destructive\\![data-variant="destructive"] > *):is(svg) {
    color: var(--destructive) !important;
  }

  :is(.tw\\:data-selected\\:\\*\\:\\[svg\\]\\:text-foreground:where([data-selected="true"]) > *):is(svg) {
    color: var(--foreground);
  }

  :is(.tw\\:\\*\\:\\[svg\\:not\\(\\[class\\*\\=size-\\]\\)\\]\\:size-4 > *):is(svg:not([class*="size-"])) {
    width: calc(calc(var(--spacing)) * 4);
    height: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:\\[\\&\\>\\*\\:not\\(\\:first-child\\)\\]\\:rounded-s-none > :not(:first-child) {
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }

  .tw\\:\\[\\&\\>\\*\\:not\\(\\:first-child\\)\\]\\:rounded-t-none > :not(:first-child) {
    border-top-left-radius: 0;
    border-top-right-radius: 0;
  }

  .tw\\:\\[\\&\\>\\*\\:not\\(\\:first-child\\)\\]\\:border-s-0 > :not(:first-child) {
    border-inline-start-style: var(--tw-border-style);
    border-inline-start-width: 0;
  }

  .tw\\:\\[\\&\\>\\*\\:not\\(\\:first-child\\)\\]\\:border-t-0 > :not(:first-child) {
    border-top-style: var(--tw-border-style);
    border-top-width: 0;
  }

  .tw\\:\\[\\&\\>\\*\\:not\\(\\:last-child\\)\\]\\:rounded-e-none > :not(:last-child) {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }

  .tw\\:\\[\\&\\>\\*\\:not\\(\\:last-child\\)\\]\\:rounded-b-none > :not(:last-child) {
    border-bottom-right-radius: 0;
    border-bottom-left-radius: 0;
  }

  .tw\\:\\[\\&\\>\\[data-slot\\=dropdown-menu-checkbox-item-indicator\\]\\]\\:hidden > [data-slot="dropdown-menu-checkbox-item-indicator"], .tw\\:\\[\\&\\>\\[data-slot\\=menubar-checkbox-item-indicator\\]\\]\\:hidden > [data-slot="menubar-checkbox-item-indicator"] {
    display: none;
  }

  .tw\\:has-\\[select\\[aria-hidden\\=true\\]\\:last-child\\]\\:\\[\\&\\>\\[data-slot\\=select-trigger\\]\\:last-of-type\\]\\:rounded-e-lg:has(:is(select[aria-hidden="true"]:last-child)) > [data-slot="select-trigger"]:last-of-type {
    border-start-end-radius: var(--radius);
    border-end-end-radius: var(--radius);
  }

  .tw\\:\\[\\&\\>\\[data-slot\\=select-trigger\\]\\:not\\(\\[class\\*\\=w-\\]\\)\\]\\:w-fit > [data-slot="select-trigger"]:not([class*="w-"]) {
    width: fit-content;
  }

  .tw\\:\\[\\&\\>\\[data-slot\\]\\:not\\(\\:has\\(\\~\\[data-slot\\]\\)\\)\\]\\:rounded-e-lg\\! > [data-slot]:not(:has( ~ [data-slot])) {
    border-start-end-radius: var(--radius) !important;
    border-end-end-radius: var(--radius) !important;
  }

  .tw\\:\\[\\&\\>\\[data-slot\\]\\:not\\(\\:has\\(\\~\\[data-slot\\]\\)\\)\\]\\:rounded-b-lg\\! > [data-slot]:not(:has( ~ [data-slot])) {
    border-bottom-right-radius: var(--radius) !important;
    border-bottom-left-radius: var(--radius) !important;
  }

  .tw\\:\\[\\&\\>a\\]\\:underline > a {
    text-decoration-line: underline;
  }

  .tw\\:\\[\\&\\>a\\]\\:underline-offset-4 > a {
    text-underline-offset: 4px;
  }

  .tw\\:\\[\\&\\>a\\:hover\\]\\:text-primary > a:hover {
    color: var(--primary);
  }

  .tw\\:\\[\\&\\>blockquote\\]\\:my-0 > blockquote {
    margin-block: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:\\[\\&\\>blockquote\\]\\:border-s-0 > blockquote {
    border-inline-start-style: var(--tw-border-style);
    border-inline-start-width: 0;
  }

  .tw\\:\\[\\&\\>blockquote\\]\\:p-0 > blockquote {
    padding: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:\\[\\&\\>blockquote\\]\\:ps-0 > blockquote {
    padding-inline-start: calc(calc(var(--spacing)) * 0);
  }

  .tw\\:\\[\\&\\>blockquote\\]\\:font-normal > blockquote {
    --tw-font-weight: var(--tw-font-weight-normal);
    font-weight: var(--tw-font-weight-normal);
  }

  .tw\\:\\[\\&\\>blockquote\\]\\:text-foreground > blockquote {
    color: var(--foreground);
  }

  .tw\\:\\[\\&\\>blockquote\\]\\:not-italic > blockquote {
    font-style: normal;
  }

  .tw\\:\\[\\&\\>input\\]\\:flex-1 > input {
    flex: 1;
  }

  .tw\\:has-\\[\\>\\[data-align\\=block-end\\]\\]\\:\\[\\&\\>input\\]\\:pt-3:has( > [data-align="block-end"]) > input {
    padding-top: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:has-\\[\\>\\[data-align\\=block-start\\]\\]\\:\\[\\&\\>input\\]\\:pb-3:has( > [data-align="block-start"]) > input {
    padding-bottom: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:has-\\[\\>\\[data-align\\=inline-end\\]\\]\\:\\[\\&\\>input\\]\\:pe-1\\.5:has( > [data-align="inline-end"]) > input {
    padding-inline-end: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:has-\\[\\>\\[data-align\\=inline-start\\]\\]\\:\\[\\&\\>input\\]\\:ps-1\\.5:has( > [data-align="inline-start"]) > input {
    padding-inline-start: calc(calc(var(--spacing)) * 1.5);
  }

  .tw\\:\\[\\&\\>kbd\\]\\:rounded-\\[calc\\(var\\(--radius\\)-5px\\)\\] > kbd {
    border-radius: calc(var(--radius) - 5px);
  }

  .tw\\:\\[\\&\\>li\\]\\:mt-2 > li {
    margin-top: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:\\[\\&\\>span\\:last-child\\]\\:truncate > span:last-child {
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
  }

  .tw\\:\\[\\&\\>svg\\]\\:pointer-events-none > svg {
    pointer-events: none;
  }

  .tw\\:\\[\\&\\>svg\\]\\:size-3\\! > svg {
    width: calc(calc(var(--spacing)) * 3) !important;
    height: calc(calc(var(--spacing)) * 3) !important;
  }

  .tw\\:\\[\\&\\>svg\\]\\:size-3\\.5 > svg {
    width: calc(calc(var(--spacing)) * 3.5);
    height: calc(calc(var(--spacing)) * 3.5);
  }

  .tw\\:\\[\\&\\>svg\\]\\:size-4 > svg {
    width: calc(calc(var(--spacing)) * 4);
    height: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:\\[\\&\\>svg\\]\\:shrink-0 > svg {
    flex-shrink: 0;
  }

  .tw\\:\\[\\&\\>svg\\]\\:text-sidebar-accent-foreground > svg {
    color: var(--sidebar-accent-foreground);
  }

  .tw\\:group-has-data-\\[size\\=lg\\]\\/avatar-group\\:\\[\\&\\>svg\\]\\:size-5:is(:where(.tw\\:group\\/avatar-group):has([data-size="lg"]) *) > svg {
    width: calc(calc(var(--spacing)) * 5);
    height: calc(calc(var(--spacing)) * 5);
  }

  .tw\\:group-has-data-\\[size\\=sm\\]\\/avatar-group\\:\\[\\&\\>svg\\]\\:size-3:is(:where(.tw\\:group\\/avatar-group):has([data-size="sm"]) *) > svg {
    width: calc(calc(var(--spacing)) * 3);
    height: calc(calc(var(--spacing)) * 3);
  }

  .tw\\:group-data-\\[size\\=default\\]\\/avatar\\:\\[\\&\\>svg\\]\\:size-2:is(:where(.tw\\:group\\/avatar)[data-size="default"] *) > svg, .tw\\:group-data-\\[size\\=lg\\]\\/avatar\\:\\[\\&\\>svg\\]\\:size-2:is(:where(.tw\\:group\\/avatar)[data-size="lg"] *) > svg {
    width: calc(calc(var(--spacing)) * 2);
    height: calc(calc(var(--spacing)) * 2);
  }

  .tw\\:group-data-\\[size\\=sm\\]\\/avatar\\:\\[\\&\\>svg\\]\\:hidden:is(:where(.tw\\:group\\/avatar)[data-size="sm"] *) > svg {
    display: none;
  }

  .tw\\:\\[\\&\\>svg\\:not\\(\\[class\\*\\=size-\\]\\)\\]\\:size-3\\.5 > svg:not([class*="size-"]) {
    width: calc(calc(var(--spacing)) * 3.5);
    height: calc(calc(var(--spacing)) * 3.5);
  }

  .tw\\:\\[\\&\\>svg\\:not\\(\\[class\\*\\=size-\\]\\)\\]\\:size-4 > svg:not([class*="size-"]) {
    width: calc(calc(var(--spacing)) * 4);
    height: calc(calc(var(--spacing)) * 4);
  }

  .tw\\:\\[\\&\\>tr\\]\\:last\\:border-b-0 > tr:last-child {
    border-bottom-style: var(--tw-border-style);
    border-bottom-width: 0;
  }

  .tw\\:\\[\\&\\[align\\=center\\]\\]\\:text-center[align="center"] {
    text-align: center;
  }

  .tw\\:\\[\\&\\[align\\=right\\]\\]\\:text-right[align="right"] {
    text-align: right;
  }

  .tw\\:\\[\\&\\[aria-orientation\\=horizontal\\]\\>div\\]\\:rotate-90[aria-orientation="horizontal"] > div {
    rotate: 90deg;
  }

  [data-side="primary"][data-collapsible="offcanvas"] .tw\\:\\[\\[data-side\\=primary\\]\\[data-collapsible\\=offcanvas\\]_\\&\\]\\:-end-2 {
    inset-inline-end: calc(calc(var(--spacing)) * -2);
  }

  [data-side="primary"][data-state="collapsed"] .tw\\:\\[\\[data-side\\=primary\\]\\[data-state\\=collapsed\\]_\\&\\]\\:cursor-e-resize {
    cursor: e-resize;
  }

  [data-side="primary"][data-state="collapsed"] .tw\\:rtl\\:\\[\\[data-side\\=primary\\]\\[data-state\\=collapsed\\]_\\&\\]\\:cursor-w-resize:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *) {
    cursor: w-resize;
  }

  [data-side="secondary"][data-collapsible="offcanvas"] .tw\\:\\[\\[data-side\\=secondary\\]\\[data-collapsible\\=offcanvas\\]_\\&\\]\\:-start-2 {
    inset-inline-start: calc(calc(var(--spacing)) * -2);
  }

  [data-side="secondary"][data-state="collapsed"] .tw\\:\\[\\[data-side\\=secondary\\]\\[data-state\\=collapsed\\]_\\&\\]\\:cursor-w-resize {
    cursor: w-resize;
  }

  [data-side="secondary"][data-state="collapsed"] .tw\\:rtl\\:\\[\\[data-side\\=secondary\\]\\[data-state\\=collapsed\\]_\\&\\]\\:cursor-e-resize:where(:dir(rtl), [dir="rtl"], [dir="rtl"] *) {
    cursor: e-resize;
  }
}

@property --tw-animation-delay {
  syntax: "*";
  inherits: false;
  initial-value: 0s;
}

@property --tw-animation-direction {
  syntax: "*";
  inherits: false;
  initial-value: normal;
}

@property --tw-animation-duration {
  syntax: "*";
  inherits: false
}

@property --tw-animation-fill-mode {
  syntax: "*";
  inherits: false;
  initial-value: none;
}

@property --tw-animation-iteration-count {
  syntax: "*";
  inherits: false;
  initial-value: 1;
}

@property --tw-enter-blur {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-enter-opacity {
  syntax: "*";
  inherits: false;
  initial-value: 1;
}

@property --tw-enter-rotate {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-enter-scale {
  syntax: "*";
  inherits: false;
  initial-value: 1;
}

@property --tw-enter-translate-x {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-enter-translate-y {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-exit-blur {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-exit-opacity {
  syntax: "*";
  inherits: false;
  initial-value: 1;
}

@property --tw-exit-rotate {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-exit-scale {
  syntax: "*";
  inherits: false;
  initial-value: 1;
}

@property --tw-exit-translate-x {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-exit-translate-y {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@font-face {
  font-family: IBM Plex Sans Variable;
  font-style: normal;
  font-display: swap;
  font-weight: 100 700;
  src: url("./files/ibm-plex-sans-cyrillic-ext-wght-normal.woff2") format("woff2-variations");
  unicode-range: U+460-52F, U+1C80-1C8A, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F;
}

@font-face {
  font-family: IBM Plex Sans Variable;
  font-style: normal;
  font-display: swap;
  font-weight: 100 700;
  src: url("./files/ibm-plex-sans-cyrillic-wght-normal.woff2") format("woff2-variations");
  unicode-range: U+301, U+400-45F, U+490-491, U+4B0-4B1, U+2116;
}

@font-face {
  font-family: IBM Plex Sans Variable;
  font-style: normal;
  font-display: swap;
  font-weight: 100 700;
  src: url("./files/ibm-plex-sans-greek-wght-normal.woff2") format("woff2-variations");
  unicode-range: U+370-377, U+37A-37F, U+384-38A, U+38C, U+38E-3A1, U+3A3-3FF;
}

@font-face {
  font-family: IBM Plex Sans Variable;
  font-style: normal;
  font-display: swap;
  font-weight: 100 700;
  src: url("./files/ibm-plex-sans-vietnamese-wght-normal.woff2") format("woff2-variations");
  unicode-range: U+102-103, U+110-111, U+128-129, U+168-169, U+1A0-1A1, U+1AF-1B0, U+300-301, U+303-304, U+308-309, U+323, U+329, U+1EA0-1EF9, U+20AB;
}

@font-face {
  font-family: IBM Plex Sans Variable;
  font-style: normal;
  font-display: swap;
  font-weight: 100 700;
  src: url("./files/ibm-plex-sans-latin-ext-wght-normal.woff2") format("woff2-variations");
  unicode-range: U+100-2BA, U+2BD-2C5, U+2C7-2CC, U+2CE-2D7, U+2DD-2FF, U+304, U+308, U+329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;
}

@font-face {
  font-family: IBM Plex Sans Variable;
  font-style: normal;
  font-display: swap;
  font-weight: 100 700;
  src: url("./files/ibm-plex-sans-latin-wght-normal.woff2") format("woff2-variations");
  unicode-range: U+??, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+304, U+308, U+329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}

.light, :root {
  --radius: .625rem;
  --spacing: .25rem;
  --background: oklch(100% 0 0);
  --foreground: oklch(13.71% .036 258.53);
  --card: oklch(100% 0 0);
  --card-foreground: oklch(13.71% .036 258.53);
  --popover: oklch(98.43% .0018 248.56);
  --popover-foreground: oklch(13.71% .036 258.53);
  --primary: oklch(20.79% .0399 265.73);
  --primary-foreground: oklch(98.38% .0036 248.23);
  --secondary: oklch(95.89% .011 248.06);
  --secondary-foreground: oklch(20.79% .0399 265.73);
  --muted: oklch(95.89% .011 248.06);
  --muted-foreground: oklch(55.47% .0408 257.45);
  --accent: oklch(95.89% .011 248.06);
  --accent-foreground: oklch(20.79% .0399 265.73);
  --destructive: oklch(63.69% .2077 25.32);
  --destructive-foreground: oklch(98.38% .0036 248.23);
  --success-foreground: oklch(62.7% .194 149.214);
  --diff-deleted: oklch(57.7% .245 27.325);
  --warning: oklch(84% .16 84);
  --warning-foreground: oklch(28% .07 46);
  --border: oklch(92.9% .0127 255.58);
  --input: oklch(92.9% .0127 255.58);
  --ring: oklch(13.71% .036 258.53);
  --chart-1: oklch(64.6% .222 41.116);
  --chart-2: oklch(60% .118 184.704);
  --chart-3: oklch(39.8% .07 227.392);
  --chart-4: oklch(82.8% .189 84.429);
  --chart-5: oklch(76.9% .188 70.08);
  --sidebar: oklch(98.43% .0018 248.56);
  --sidebar-foreground: oklch(13.71% .036 258.53);
  --sidebar-primary: oklch(20.79% .0399 265.73);
  --sidebar-primary-foreground: oklch(98.38% .0036 248.23);
  --sidebar-accent: oklch(95.89% .011 248.06);
  --sidebar-accent-foreground: oklch(20.79% .0399 265.73);
  --sidebar-border: oklch(92.9% .0127 255.58);
  --sidebar-ring: oklch(13.71% .036 258.53);
}

.dark {
  --background: oklch(13.71% .036 258.53);
  --foreground: oklch(98.38% .0036 248.23);
  --card: oklch(13.71% .036 258.53);
  --card-foreground: oklch(98.38% .0036 248.23);
  --popover: oklch(13.71% .036 258.53);
  --popover-foreground: oklch(98.38% .0036 248.23);
  --primary: oklch(98.38% .0036 248.23);
  --primary-foreground: oklch(20.79% .0399 265.73);
  --secondary: oklch(28% .037 259.98);
  --secondary-foreground: oklch(98.38% .0036 248.23);
  --muted: oklch(28% .037 259.98);
  --muted-foreground: oklch(71.07% .0351 256.8);
  --accent: oklch(28% .037 259.98);
  --accent-foreground: oklch(98.38% .0036 248.23);
  --destructive: oklch(39.6% .1331 25.71);
  --destructive-foreground: oklch(98.38% .0036 248.23);
  --success-foreground: oklch(79.2% .209 151.711);
  --diff-deleted: oklch(70.4% .191 22.216);
  --warning: oklch(41% .11 46);
  --warning-foreground: oklch(99% .02 95);
  --border: oklch(44.54% .0374 257.3);
  --input: oklch(44.54% .0374 257.3);
  --ring: oklch(86.88% .0199 252.89);
  --chart-1: oklch(48.8% .243 264.376);
  --chart-2: oklch(69.6% .17 162.48);
  --chart-3: oklch(76.9% .188 70.08);
  --chart-4: oklch(62.7% .265 303.9);
  --chart-5: oklch(64.5% .246 16.439);
  --sidebar: oklch(13.71% .036 258.53);
  --sidebar-foreground: oklch(71.07% .0351 256.8);
  --sidebar-primary: oklch(98.38% .0036 248.23);
  --sidebar-primary-foreground: oklch(20.79% .0399 265.73);
  --sidebar-accent: oklch(28% .037 259.98);
  --sidebar-accent-foreground: oklch(71.07% .0351 256.8);
  --sidebar-border: oklch(28% .037 259.98);
  --sidebar-ring: oklch(86.88% .0199 252.89);
}

.paratext-light {
  --background: oklch(100% 0 0);
  --foreground: oklch(15.3% .006 107.1);
  --card: oklch(100% 0 0);
  --card-foreground: oklch(15.3% .006 107.1);
  --popover: oklch(100% 0 0);
  --popover-foreground: oklch(15.3% .006 107.1);
  --primary: oklch(55.5% .163 48.998);
  --primary-foreground: oklch(98.7% .022 95.277);
  --secondary: oklch(96.7% .001 286.375);
  --secondary-foreground: oklch(21% .006 285.885);
  --muted: oklch(96.6% .005 106.5);
  --muted-foreground: oklch(58% .031 107.3);
  --accent: oklch(96.6% .005 106.5);
  --accent-foreground: oklch(22.8% .013 107.4);
  --destructive: oklch(57.7% .245 27.325);
  --destructive-foreground: oklch(98.38% .0036 248.23);
  --success-foreground: oklch(62.7% .194 149.214);
  --diff-deleted: oklch(57.7% .245 27.325);
  --warning: oklch(84% .16 84);
  --warning-foreground: oklch(28% .07 46);
  --border: oklch(93% .007 106.5);
  --input: oklch(93% .007 106.5);
  --ring: oklch(73.7% .021 106.9);
  --chart-1: oklch(88% .011 106.6);
  --chart-2: oklch(58% .031 107.3);
  --chart-3: oklch(46.6% .025 107.3);
  --chart-4: oklch(39.4% .023 107.4);
  --chart-5: oklch(28.6% .016 107.4);
  --sidebar: oklch(98.8% .003 106.5);
  --sidebar-foreground: oklch(15.3% .006 107.1);
  --sidebar-primary: oklch(66.6% .179 58.318);
  --sidebar-primary-foreground: oklch(98.7% .022 95.277);
  --sidebar-accent: oklch(96.6% .005 106.5);
  --sidebar-accent-foreground: oklch(22.8% .013 107.4);
  --sidebar-border: oklch(93% .007 106.5);
  --sidebar-ring: oklch(73.7% .021 106.9);
}

.paratext-dark {
  --background: oklch(15.3% .006 107.1);
  --foreground: oklch(98.8% .003 106.5);
  --card: oklch(22.8% .013 107.4);
  --card-foreground: oklch(98.8% .003 106.5);
  --popover: oklch(22.8% .013 107.4);
  --popover-foreground: oklch(98.8% .003 106.5);
  --primary: oklch(47.3% .137 46.201);
  --primary-foreground: oklch(98.7% .022 95.277);
  --secondary: oklch(27.4% .006 286.033);
  --secondary-foreground: oklch(98.5% 0 0);
  --muted: oklch(28.6% .016 107.4);
  --muted-foreground: oklch(73.7% .021 106.9);
  --accent: oklch(28.6% .016 107.4);
  --accent-foreground: oklch(98.8% .003 106.5);
  --destructive: oklch(70.4% .191 22.216);
  --destructive-foreground: oklch(98.38% .0036 248.23);
  --success-foreground: oklch(79.2% .209 151.711);
  --diff-deleted: oklch(70.4% .191 22.216);
  --warning: oklch(41% .11 46);
  --warning-foreground: oklch(99% .02 95);
  --border: oklch(100% 0 0 / .1);
  --input: oklch(100% 0 0 / .15);
  --ring: oklch(58% .031 107.3);
  --chart-1: oklch(88% .011 106.6);
  --chart-2: oklch(58% .031 107.3);
  --chart-3: oklch(46.6% .025 107.3);
  --chart-4: oklch(39.4% .023 107.4);
  --chart-5: oklch(28.6% .016 107.4);
  --sidebar: oklch(22.8% .013 107.4);
  --sidebar-foreground: oklch(98.8% .003 106.5);
  --sidebar-primary: oklch(76.9% .188 70.08);
  --sidebar-primary-foreground: oklch(27.9% .077 45.635);
  --sidebar-accent: oklch(28.6% .016 107.4);
  --sidebar-accent-foreground: oklch(98.8% .003 106.5);
  --sidebar-border: oklch(100% 0 0 / .1);
  --sidebar-ring: oklch(58% .031 107.3);
}

@property --tw-translate-x {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-translate-y {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-translate-z {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-rotate-x {
  syntax: "*";
  inherits: false
}

@property --tw-rotate-y {
  syntax: "*";
  inherits: false
}

@property --tw-rotate-z {
  syntax: "*";
  inherits: false
}

@property --tw-skew-x {
  syntax: "*";
  inherits: false
}

@property --tw-skew-y {
  syntax: "*";
  inherits: false
}

@property --tw-space-y-reverse {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-space-x-reverse {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-divide-x-reverse {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-border-style {
  syntax: "*";
  inherits: false;
  initial-value: solid;
}

@property --tw-divide-y-reverse {
  syntax: "*";
  inherits: false;
  initial-value: 0;
}

@property --tw-gradient-position {
  syntax: "*";
  inherits: false
}

@property --tw-gradient-from {
  syntax: "<color>";
  inherits: false;
  initial-value: #0000;
}

@property --tw-gradient-via {
  syntax: "<color>";
  inherits: false;
  initial-value: #0000;
}

@property --tw-gradient-to {
  syntax: "<color>";
  inherits: false;
  initial-value: #0000;
}

@property --tw-gradient-stops {
  syntax: "*";
  inherits: false
}

@property --tw-gradient-via-stops {
  syntax: "*";
  inherits: false
}

@property --tw-gradient-from-position {
  syntax: "<length-percentage>";
  inherits: false;
  initial-value: 0%;
}

@property --tw-gradient-via-position {
  syntax: "<length-percentage>";
  inherits: false;
  initial-value: 50%;
}

@property --tw-gradient-to-position {
  syntax: "<length-percentage>";
  inherits: false;
  initial-value: 100%;
}

@property --tw-leading {
  syntax: "*";
  inherits: false
}

@property --tw-font-weight {
  syntax: "*";
  inherits: false
}

@property --tw-tracking {
  syntax: "*";
  inherits: false
}

@property --tw-ordinal {
  syntax: "*";
  inherits: false
}

@property --tw-slashed-zero {
  syntax: "*";
  inherits: false
}

@property --tw-numeric-figure {
  syntax: "*";
  inherits: false
}

@property --tw-numeric-spacing {
  syntax: "*";
  inherits: false
}

@property --tw-numeric-fraction {
  syntax: "*";
  inherits: false
}

@property --tw-shadow {
  syntax: "*";
  inherits: false;
  initial-value: 0 0 #0000;
}

@property --tw-shadow-color {
  syntax: "*";
  inherits: false
}

@property --tw-shadow-alpha {
  syntax: "<percentage>";
  inherits: false;
  initial-value: 100%;
}

@property --tw-inset-shadow {
  syntax: "*";
  inherits: false;
  initial-value: 0 0 #0000;
}

@property --tw-inset-shadow-color {
  syntax: "*";
  inherits: false
}

@property --tw-inset-shadow-alpha {
  syntax: "<percentage>";
  inherits: false;
  initial-value: 100%;
}

@property --tw-ring-color {
  syntax: "*";
  inherits: false
}

@property --tw-ring-shadow {
  syntax: "*";
  inherits: false;
  initial-value: 0 0 #0000;
}

@property --tw-inset-ring-color {
  syntax: "*";
  inherits: false
}

@property --tw-inset-ring-shadow {
  syntax: "*";
  inherits: false;
  initial-value: 0 0 #0000;
}

@property --tw-ring-inset {
  syntax: "*";
  inherits: false
}

@property --tw-ring-offset-width {
  syntax: "<length>";
  inherits: false;
  initial-value: 0;
}

@property --tw-ring-offset-color {
  syntax: "*";
  inherits: false;
  initial-value: #fff;
}

@property --tw-ring-offset-shadow {
  syntax: "*";
  inherits: false;
  initial-value: 0 0 #0000;
}

@property --tw-blur {
  syntax: "*";
  inherits: false
}

@property --tw-brightness {
  syntax: "*";
  inherits: false
}

@property --tw-contrast {
  syntax: "*";
  inherits: false
}

@property --tw-grayscale {
  syntax: "*";
  inherits: false
}

@property --tw-hue-rotate {
  syntax: "*";
  inherits: false
}

@property --tw-invert {
  syntax: "*";
  inherits: false
}

@property --tw-opacity {
  syntax: "*";
  inherits: false
}

@property --tw-saturate {
  syntax: "*";
  inherits: false
}

@property --tw-sepia {
  syntax: "*";
  inherits: false
}

@property --tw-drop-shadow {
  syntax: "*";
  inherits: false
}

@property --tw-drop-shadow-color {
  syntax: "*";
  inherits: false
}

@property --tw-drop-shadow-alpha {
  syntax: "<percentage>";
  inherits: false;
  initial-value: 100%;
}

@property --tw-drop-shadow-size {
  syntax: "*";
  inherits: false
}

@property --tw-duration {
  syntax: "*";
  inherits: false
}

@property --tw-ease {
  syntax: "*";
  inherits: false
}

@property --tw-content {
  syntax: "*";
  inherits: false;
  initial-value: "";
}

@property --tw-outline-style {
  syntax: "*";
  inherits: false;
  initial-value: solid;
}

@property --tw-backdrop-blur {
  syntax: "*";
  inherits: false
}

@property --tw-backdrop-brightness {
  syntax: "*";
  inherits: false
}

@property --tw-backdrop-contrast {
  syntax: "*";
  inherits: false
}

@property --tw-backdrop-grayscale {
  syntax: "*";
  inherits: false
}

@property --tw-backdrop-hue-rotate {
  syntax: "*";
  inherits: false
}

@property --tw-backdrop-invert {
  syntax: "*";
  inherits: false
}

@property --tw-backdrop-opacity {
  syntax: "*";
  inherits: false
}

@property --tw-backdrop-saturate {
  syntax: "*";
  inherits: false
}

@property --tw-backdrop-sepia {
  syntax: "*";
  inherits: false
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes pulse {
  50% {
    opacity: .5;
  }
}

@keyframes enter {
  from {
    opacity: var(--tw-enter-opacity, 1);
    transform: translate3d(var(--tw-enter-translate-x, 0),var(--tw-enter-translate-y, 0),0)scale3d(var(--tw-enter-scale, 1),var(--tw-enter-scale, 1),var(--tw-enter-scale, 1))rotate(var(--tw-enter-rotate, 0));
    filter: blur(var(--tw-enter-blur, 0));
  }
}

@keyframes exit {
  to {
    opacity: var(--tw-exit-opacity, 1);
    transform: translate3d(var(--tw-exit-translate-x, 0),var(--tw-exit-translate-y, 0),0)scale3d(var(--tw-exit-scale, 1),var(--tw-exit-scale, 1),var(--tw-exit-scale, 1))rotate(var(--tw-exit-rotate, 0));
    filter: blur(var(--tw-exit-blur, 0));
  }
}
/* By default the editor is too tall for the footnote editor, even while empty, so this makes it
   shorter. */
.footnote-editor .editor-input {
  min-height: 75px;
}

.footnote-editor .typeahead-popover {
  z-index: 300;
}

.footnote-editor .immutable-note-caller {
  display: none;
}

/* Need to be able to override the styles for the editor that happens to have an underscore */
/* stylelint-disable selector-class-pattern */
.footnote-editor .text-spacing .usfm_p {
  text-indent: 0;
}

/* \\fp (footnote paragraph) displays like a paragraph start — a line break before its span —
   while the note stays one inline run in the data (no newline ever enters USJ or USFM). A
   ::before generated line break is used instead of \`display: block\` because it keeps the span
   inline (the trailing \\f* closer glyph stays on the last content line instead of dropping to
   its own line) and the pseudo-element is not in the DOM, so the caret can never land in it and
   the editor's selection/serialization are untouched. Mirrors the structural rule in the
   editor's usj-nodes stylesheet so the popover renders the break even when the host page does
   not load that stylesheet (e.g. Storybook). */
.footnote-editor .note.expanded .usfm_fp::before {
  content: '\\A';
  white-space: pre;
}
/**
 * This file was automatically generated on installation of the Shadcn/Lexical editor. The default
 * location of this file has been changed to integrate better with our project structure.
 *
 * Original file location: src/components/editor/themes/editor-theme.css
 *
 * Shadcn/Lexical Editor Documentation: https://shadcn-editor.vercel.app/docs/
 */

/* stylelint-disable selector-class-pattern */
/* Lexical editor theme classes use camelCase naming convention */

.EditorTheme__code {
  background-color: transparent;
  font-family: Menlo, Consolas, Monaco, monospace;
  display: block;
  padding: 8px 8px 8px 52px;
  line-height: 1.53;
  font-size: 13px;
  margin: 0;
  margin-top: 8px;
  margin-bottom: 8px;
  overflow-x: auto;
  border: 1px solid #ccc;
  position: relative;
  border-radius: 8px;
  tab-size: 2;
}

.EditorTheme__code::before {
  content: attr(data-gutter);
  position: absolute;
  background-color: transparent;
  border-right: 1px solid #ccc;
  left: 0;
  top: 0;
  padding: 8px;
  color: #777;
  white-space: pre-wrap;
  text-align: right;
  min-width: 25px;
}

.EditorTheme__table {
  border-collapse: collapse;
  border-spacing: 0;
  overflow-y: scroll;
  overflow-x: scroll;
  table-layout: fixed;
  width: fit-content;
  width: 100%;
  margin: 0 0 30px;
}

.EditorTheme__tokenComment {
  color: slategray;
}

.EditorTheme__tokenPunctuation {
  color: #999;
}

.EditorTheme__tokenProperty {
  color: #905;
}

.EditorTheme__tokenSelector {
  color: #690;
}

.EditorTheme__tokenOperator {
  color: #9a6e3a;
}

.EditorTheme__tokenAttr {
  color: #07a;
}

.EditorTheme__tokenVariable {
  color: #e90;
}

.EditorTheme__tokenFunction {
  color: #dd4a68;
}

.Collapsible__container {
  background-color: var(--background);
  border: 1px solid #ccc;
  border-radius: 0.5rem;
  margin-bottom: 0.5rem;
}

.Collapsible__title {
  padding: 0.25rem;
  padding-left: 1rem;
  position: relative;
  font-weight: bold;
  outline: none;
  cursor: pointer;
  list-style-type: disclosure-closed;
  list-style-position: inside;
}

.Collapsible__title p {
  display: inline-flex;
}

.Collapsible__title::marker {
  color: lightgray;
}

.Collapsible__container[open] > .Collapsible__title {
  list-style-type: disclosure-open;
}
.banded-row:hover {
  cursor: pointer;
}

.banded-row[data-state='selected']:hover {
  cursor: default;
}
`);
//# sourceMappingURL=experimental.cjs.map
