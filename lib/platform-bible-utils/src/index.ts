// Classes
export { AsyncVariable } from './promises/async-variable';
export { Collator } from './intl/intl-collator';
export { DateTimeFormat } from './intl/intl-date-time-format';
export { DocumentCombiner } from './document-combiner';
export { EventRollingTimeCounter } from './event-rolling-time-counter';
export { GraphemeString, MAX_PADDING_LENGTH } from './grapheme-string';
export { Mutex } from './promises/mutex';
export { MutexMap } from './promises/mutex-map';
export { NonValidatingDocumentCombiner } from './non-validating-document-combiner';
export { NumberFormat } from './intl/intl-number-format';
export { PlatformEventEmitter } from './events/platform-event-emitter.model';
export { PromiseChainingMap } from './promises/promise-chaining-map';
export { SortedNumberMap } from './sorted-number-map';
export { SortedSet } from './sorted-set';
export { UnsubscriberAsyncList } from './lifetime-management/unsubscriber-async-list';

// Consts
export { PLATFORM_ERROR_VERSION } from './platform-error';
export {
  ABORTED,
  ALREADY_EXISTS,
  CANCELLED,
  DATA_LOSS,
  DEADLINE_EXCEEDED,
  FAILED_PRECONDITION,
  INTERNAL,
  INVALID_ARGUMENT,
  NOT_FOUND,
  OUT_OF_RANGE,
  PERMISSION_DENIED,
  RESOURCE_EXHAUSTED,
  UNAUTHENTICATED,
  UNAVAILABLE,
  UNIMPLEMENTED,
  UNKNOWN,
} from './platform-error';
export {
  getChaptersForBook,
  offsetBook,
  offsetChapter,
  offsetVerse,
  FIRST_SCR_BOOK_NUM,
  LAST_SCR_BOOK_NUM,
  FIRST_SCR_CHAPTER_NUM,
  FIRST_SCR_VERSE_NUM,
  getLocalizeKeyForScrollGroupId,
  getLocalizeKeysForScrollGroupIds,
  defaultScrRef,
} from './scripture/scripture-util';
export {
  aggregateUnsubscribers,
  aggregateUnsubscriberAsyncs,
} from './lifetime-management/unsubscriber';
export {
  CHAPTER_TYPE,
  SEARCH_WHITESPACE_GROUP_PREFIX,
  VERSE_TYPE,
} from './scripture/usj-reader-writer.model';
export {
  usfmMarkers,
  isBlockMarker,
  isCharacterMarker,
  isParagraphMarker,
} from './markers/usfm-markers';
export {
  MIN_ZOOM_FACTOR,
  MAX_ZOOM_FACTOR,
  ZOOM_STEP,
  CONTENT_ZOOM_IN_SHORTCUT,
  CONTENT_ZOOM_OUT_SHORTCUT,
  CONTENT_ZOOM_RESET_SHORTCUT,
} from './content-zoom.util';

// Enums
export { Section } from './scripture/scripture-util';

// Functions
export {
  createSyncProxyForAsyncObject,
  debounce,
  DEBOUNCE_CANCELED_ERROR_MESSAGE,
  deepClone,
  getAllObjectFunctionNames,
  getErrorMessage,
  groupBy,
  isErrorMessageAboutParatextBlockingInternetAccess,
  isErrorMessageAboutRegistryAuthFailure,
  isString,
  newGuid,
  retryUntil,
  wait,
  waitForDuration,
} from './util';
export { sanitizeHtml } from './html-utils';
export {
  getDefaultCallerSequence,
  getNthCaller,
  getFormatCallerFunction,
} from './scripture/footnote-util';
export type { FormatScrRefRangeOptions } from './scripture/scripture-util';
export {
  areUsjContentsEqualExceptWhitespace,
  collectUsjMarkers,
  compareScrRefs,
  formatScrRef,
  formatScrRefRange,
  formatScrRefWithOptionalParts,
  getLocalizedIdFromBookNumber,
  getSectionForBook,
  isSelectableInvisibleCharOrWhiteSpace,
  normalizeScriptureSpaces,
  SELECTABLE_INVISIBLE_CHAR_OR_WHITESPACE_CLASS,
  scrRefToBBBCCC,
  scrRefToBBBCCCVVV,
} from './scripture/scripture-util';
export {
  at,
  charAt,
  codePointAt,
  endsWith,
  escapeStringRegexp,
  formatReplacementString,
  formatReplacementStringToArray,
  includes,
  indexOf,
  isLocalizeKey,
  isolateBidi,
  isWhiteSpace,
  lastIndexOf,
  normalize,
  ordinalCompare,
  padEnd,
  padStart,
  slice,
  split,
  startsWith,
  stringLength,
  substring,
  toArray,
  toKebabCase,
  transformAndEnsureRegExpArray,
  transformAndEnsureRegExpRegExpArray,
  collapseMiddleWords,
} from './string-util';
export { truncateToCopyLimit } from './copy-limit.util';
export { getPaneSizeLimits } from './pane-utils';
export { newPlatformError, isPlatformError } from './platform-error';
export { default as deepEqual } from './equality-checking';
export { default as isSubset } from './subset-checking';
export { serialize, deserialize, isSerializable, htmlEncode } from './serialization';
export { default as getCurrentLocale } from './intl/intl-util';
export { default as formatBytes } from './number-utils';
export { default as ensureArray } from './array-util';
export {
  normalizeProjectId,
  formatProjectTitle,
  getProjectDisplayName,
  getSavedProjectTitle,
  hasDistinctFullName,
  normalizeFullName,
  formatProjectName,
  PROJECT_NAME_SEPARATOR,
  compareProjectsByName,
  compareProjectShortNames,
  type ProjectNames,
} from './project-util';
export { createCachedInitializer } from './promises/cached-initializer';
export { formatTimeSpan, formatRelativeDate } from './date-time-format-util';
export { MODIFIER_KEYS, getLocalizeKeyForPhysicalKey } from './keyboard-util';
export {
  getProjectOpenBlockedReasonKey,
  notifyProjectOpenBlocked,
  PROJECT_OPEN_BLOCKED_FALLBACK_KEY,
  PROJECT_OPEN_BLOCKED_FALLBACK_MESSAGE,
  toProjectOpenBlockedReasonKey,
  type NotifyProjectOpenBlockedDependencies,
} from './project-open-blocked-util';
export { computeEffectiveStructureProtection } from './structure-protection.util';
export { clampZoom, roundZoom, adjustZoomFactor } from './content-zoom.util';

// Types
export type { EffectiveStructureProtectionInputs } from './structure-protection.util';
export type { NameablePhysicalKey } from './keyboard-util';
export type {
  DebouncedFunction,
  DeepPartial,
  KebabCase,
  Prettify,
  ReplaceType,
  UnionToIntersection,
} from './util';
export type {
  Dispose,
  OnDidDispose,
  CannotHaveOnDidDispose,
  CanHaveOnDidDispose,
} from './lifetime-management/disposal.model';
export type { PaneSizeLimitsOptions } from './pane-utils';
export type { ContentZoomShortcut } from './content-zoom.util';
export type { PlatformError, PlatformErrorCode } from './platform-error';
export type {
  PlatformEventHandler,
  PlatformEvent,
  PlatformEventAsync,
} from './events/platform-event';
export type {
  BookInfo,
  ScrollGroupId,
  ScriptureNode,
  ScriptureSelection,
  ScriptureTextAnchor,
} from './scripture/scripture.model';
export type { Unsubscriber, UnsubscriberAsync } from './lifetime-management/unsubscriber';
export type { DocumentCombinerOptions, JsonDocumentLike } from './document-combiner';
export type {
  DateYYYYMMDD,
  LanguageStrings,
  LocalizedStringDataContribution,
  LocalizedStringDeprecationInfo,
  LocalizedStringValue,
  StringMetadata,
  StringsMetadata,
} from './extension-contributions/localized-strings.model';
export { localizedStringsDocumentSchema } from './extension-contributions/localized-strings.model';
export {
  isResolvedLocalizedValue,
  localizedStringOrUndefined,
  resolveLocalizedString,
} from './localization.util';
export type {
  LocalizeKey,
  ReferencedItem,
  OrderedItem,
  OrderedExtensibleContainer,
  InterfaceMode,
  MenuItemBase,
  MenuItemContainingSubmenu,
  MenuItemContainingCommand,
  MenuGroupDetailsInColumn,
  MenuGroupDetailsInSubMenu,
  MenuColumnWithHeader,
  GroupsInSingleColumnMenu,
  GroupsInMultiColumnMenu,
  ColumnsWithHeaders,
  SingleColumnMenu,
  MultiColumnMenu,
  WebViewMenu,
  WebViewMenus,
  PlatformMenus,
  Localized,
} from './extension-contributions/menus.model';
export { menuDocumentSchema } from './extension-contributions/menus.model';
export type { PaletteItem } from './palette.types';
export {
  PROJECT_SELECTOR_CUSTOM_DATA_KEYS,
  makeProjectSelectorCustomData,
  recencyMapFromOrderedIds,
} from './project-selector-custom-data';
export type { ProjectSelectorCustomDataShape } from './project-selector-custom-data';
export type { ContextKeyValue, ContextKeyLookup } from './context-keys/context-keys.model';
export { isValidContextKey, isValidContextKeyValue } from './context-keys/context-keys.model';
export type {
  WhenExpressionAst,
  WhenExpressionPropertySegment,
} from './context-keys/when-expression';
export {
  evaluateWhenExpression,
  getTemplateVarNames,
  parseWhenExpression,
} from './context-keys/when-expression';
export type { EvaluatableMenu, WhenExpressionErrorHandler } from './context-keys/evaluate-menu';
export { createMenuTemplateVars, evaluateMenu } from './context-keys/evaluate-menu';
export type { DblResourceData, ResourceType } from './resources.model';
export { doesCatalogRowCoverProject } from './resources.model';
export type {
  ExtensionControlledProjectSetting,
  ExtensionControlledSetting,
  ExtensionControlledState,
  ModifierExtensionControlled,
  ModifierProject,
  ProjectSetting,
  ProjectSettingBase,
  ProjectSettingProperties,
  ProjectSettingsContribution,
  ProjectSettingsGroup,
  ProjectStateContribution,
  Setting,
  SettingBase,
  SettingProperties,
  SettingsContribution,
  SettingsGroup,
  StateBase,
  UserState,
  UserStateContribution,
} from './extension-contributions/settings.model';
export {
  projectSettingsDocumentSchema,
  settingsDocumentSchema,
} from './extension-contributions/settings.model';
export * from './extension-contributions/theme.model';
export * from './extension-contributions/theme.util';
export type {
  AttributeMarkerInfo,
  CloseableMarkerTypeInfo,
  MarkerInfo,
  MarkersMap,
  MarkerTypeInfoBase,
  MarkerTypeInfo,
  NonCloseableMarkerTypeInfo,
  NormalMarkerInfo,
} from './scripture/markers-maps/markers-map-3.0.model';
export {
  USFM_MARKERS_MAP as USFM_MARKERS_MAP_3_0,
  USFM_MARKERS_MAP_PARATEXT as USFM_MARKERS_MAP_PARATEXT_3_0,
} from './scripture/markers-maps/markers-map-3.0.model';
export type {
  ContentJsonPath,
  IUsjReaderWriter,
  PropertyJsonPath,
  UsfmScrRefVerseLocation,
  UsfmVerseLocation,
  UsfmVerseRefVerseLocation,
  UsjAttributeKeyLocation,
  UsjAttributeMarkerLocation,
  UsjBookLocation,
  UsjChapterLocation,
  UsjClosingAttributeMarkerLocation,
  UsjClosingMarkerLocation,
  UsjDocumentLocation,
  UsjFlatBookLocation,
  UsjFlatChapterLocation,
  UsjFlatTextChapterLocation,
  UsjLocation,
  UsjMarkerLocation,
  UsjNodeAndDocumentLocation,
  UsjPropertyValueLocation,
  UsjReaderWriterOptions,
  UsjSearchOptions,
  UsjSearchResult,
  UsjTextContentLocation,
  UsjVerseRefBookLocation,
  UsjVerseRefChapterLocation,
  VerseRefOffset,
} from './scripture/usj-reader-writer.model';
export { default as UsjReaderWriter } from './scripture/usj-reader-writer';
// Re-exported so consumers can type the argument to `collectUsjMarkers` (and other USJ utilities)
// without importing the third-party package directly.
export type { Usj } from '@eten-tech-foundation/scripture-utilities';
export type {
  CommentStatus,
  CommentType,
  ConflictResolutionOptions,
  LegacyComment,
  LegacyCommentThread,
} from './comments.types';
export type { Marker } from './markers/usfm-marker.model';
// MarkerType and CategoryType are (string) enums used as runtime values (e.g. comparing
// `marker.type === MarkerType.Paragraph` or `marker.category === CategoryType.DivisionMarks`), so
// they must be value exports, not type-only exports.
export { MarkerType, MarkerCategoryType as CategoryType } from './markers/usfm-marker.model';
