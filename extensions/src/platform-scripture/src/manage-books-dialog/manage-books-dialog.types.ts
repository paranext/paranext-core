/**
 * Type declarations and localization-key constants for `ManageBooksDialog`.
 *
 * Kept in a separate file so the component file stays focused on rendering. Consumers wishing to
 * use the dialog should import the strings tuple, look up the keys via `useLocalizedStrings`, and
 * pass the resolved map into the `localizedStrings` prop.
 */

/* ------------------------------------------------------------------ */
/* Action / method / strategy unions                                  */
/* ------------------------------------------------------------------ */

/** The action mode the dialog is currently presenting. */
export type ManageBooksAction = 'view' | 'create' | 'import' | 'copy' | 'delete';

/**
 * Methods for creating a new book.
 *
 * Renamed `'referenceText'` → `'fromTemplate'` on 2026-05-01 per FN-008 #1 (phase-3-ui wiring
 * adapter). The C# orchestrator's `CreationMethod` enum already uses `FromTemplate`; the frontend
 * now matches that canonical name.
 */
export type ManageBooksCreateMethod = 'empty' | 'chapterVerse' | 'fromTemplate';

/** Strategy for resolving conflicts when importing into a project that already has the book. */
export type ManageBooksImportStrategy = 'replaceEntireBooks' | 'nonExistingChapters';

/**
 * Strategy for resolving conflicts when copying into a project that already has the book.
 *
 * Mirrors {@link ManageBooksImportStrategy}. Copy surfaces the same three-way confirmation Import
 * does (Cancel / Replace entire books / Copy non-existing chapters). The frontend distinguishes the
 * two paths so the wiring layer can pass the chosen strategy to the backend once the C# side
 * accepts it. Today the `copyBooks` PAPI method has no strategy parameter (CopyBooksOrchestrator
 * unconditionally writes the full book), so both choices currently route through the same
 * `copyBooks` call and the backend behaves as `replaceEntireBooks` regardless — the same gap that
 * exists for Import. See TODO in the web-view adapter.
 */
export type ManageBooksCopyStrategy = 'replaceEntireBooks' | 'nonExistingChapters';

/**
 * Comparison state between a candidate book in a source/import file and the destination project.
 * Renamed on 2026-05-01 per FN-008 #1 to match `data-contracts.md` Section 3.7's canonical names
 * (the C# `ComparisonState` enum):
 *
 * - `'Same'` → `'filesAreSame'`
 * - `'Newer'` → `'sourceIsNewer'` (source has the more recent file)
 * - `'Older'` → `'sourceIsOlder'`
 * - `'Missing'` (was: in dest, missing in source) → `'sourceDoesNotExist'`
 * - `'New'` (was: in source, missing in dest) → `'destDoesNotExist'`
 * - `'undetermined'` → `'undetermined'` (unchanged)
 */
export type ManageBooksComparisonState =
  | 'filesAreSame'
  | 'sourceIsNewer'
  | 'sourceIsOlder'
  | 'sourceDoesNotExist'
  | 'destDoesNotExist'
  | 'undetermined';

/* ------------------------------------------------------------------ */
/* Project / book / file shapes                                       */
/* ------------------------------------------------------------------ */

/** A project that can appear in the Manage Books dropdown. */
export type ManageBooksDialogProject = {
  id: string;
  shortName: string;
  /**
   * Display name. Equal to `shortName` when no longer/friendlier name is available. Used by footer
   * summaries and other places that want a shorter label.
   */
  name: string;
  /**
   * Long human-readable name, e.g. "English Standard Version 2016". Used as the secondary label in
   * the `<ProjectSelector>` dialog pickers (Copy "From", Create "Based on").
   *
   * Optional, and absent when the project has no distinct full name — deliberately NOT mirrored
   * from the short name, which would claim a full name the project does not have and leave every
   * consumer downstream to un-claim it.
   */
  fullName?: string;
  /**
   * Whether the user has write access to this project. Sourced from the C# `ProjectSummary`. Used
   * by the dialog to disable Create / Copy / Import / Delete actions when the target project is
   * read-only.
   */
  isEditable?: boolean;
  /**
   * Whether the project is a resource (published read-only text). Sourced from PT9
   * `ScrText.IsResourceProject` via the C# `ProjectSummary.IsResource` field. Used by the Copy
   * "From" picker to exclude resources for licensing reasons (no text may be copied out of a
   * resource). The Create "Based on" picker INCLUDES resources — it only reads book/chapter
   * structure, matching PT9's CreateBooksForm. The header project picker also includes resources —
   * they get the read-only treatment via `isEditable === false`.
   */
  isResource?: boolean;
  /**
   * Locale-stable versification id for the project (the numeric `ScrVersType` as a string).
   * Forwarded to the Create "Based on" `<ProjectSelector>` so it can group projects by
   * versification with the target's versification pinned to the top.
   */
  versificationId?: string;
  /**
   * Localized versification display name (e.g. "English", "Vulgate"). Pair with `versificationId`;
   * surfaced as the section header in versification-grouping mode.
   */
  versificationName?: string;
  /**
   * Whether licensing terms prohibit using the project as the base of new text: a traditionally
   * licensed Biblica text. Sourced from the C# `ProjectSummary.IsRestrictedAsBase` field. The
   * Create "Based on" picker lists such a project but does not let it be chosen.
   */
  isRestrictedAsBase?: boolean;
  /**
   * Locale-stable project-type key (the PT9 `ProjectType` enum value, e.g. "Standard"). Forwarded
   * to the Copy "From" `<ProjectSelector>` so it can group projects by type. Arrives on the same
   * project-list round-trip as the rest of this shape, so it costs no extra fetch.
   */
  type?: string;
  /**
   * Friendlier display name for {@link type}, used as the section heading. Falls back to the raw
   * `type` key when absent.
   */
  typeName?: string;
};

/**
 * Presence/metadata for a single book in a project. A project's book list is the set of books
 * currently present in it; anything in the canonical list but not returned is treated as absent
 * ("new" for create/copy/import purposes).
 */
export type ManageBooksDialogBookInfo = {
  /** 3-letter USFM book code, e.g. 'GEN'. */
  id: string;
  /** ISO-formatted date the book was last modified in this project. */
  lastModified?: string;
};

/** A single inline-picked file associated with a book. */
export type ManageBooksImportFile = {
  /** The picked file's display name. */
  file: string;
  /** ISO date representing the picked file's last-modified timestamp. */
  date: string;
  /**
   * The picked file's already-decoded text contents. Required by the C# orchestrator on the wire
   * (`ImportFileEntry.content`). The dialog itself is presentational and does not require this
   * field, so it remains optional on the type — wiring layers that drive a real import MUST
   * populate it (story decorators omit it because they never call the orchestrator).
   */
  content?: string;
};

/* ------------------------------------------------------------------ */
/* AlertEntry / MutationResult (data-contracts §3.9, Theme 8)         */
/* ------------------------------------------------------------------ */

/** One captured alert (info / warning / error) returned by a mutation. */
export type AlertEntry = {
  /** Human-readable message body. */
  text: string;
  /** Caption / title (may be empty). */
  caption: string;
  /** Severity. Mirrors `SIL.Alert.AlertLevel` on the backend. */
  level: 'error' | 'warning' | 'info';
};

/** Standard shape returned by mutation callbacks (createBooks/deleteBooks/copyBooks/importBooks). */
export type MutationResult = {
  /**
   * Whether the mutation completed successfully overall. Optional — when omitted, treat as
   * `errors.length === 0`.
   */
  success?: boolean;
  /** Number of books successfully processed (optional summary). */
  successCount?: number;
  /** Captured non-fatal alerts (information / warning levels). */
  warnings: AlertEntry[];
  /** Captured fatal alerts (error level). */
  errors: AlertEntry[];
};

/* ------------------------------------------------------------------ */
/* Greek Esther                                                       */
/* ------------------------------------------------------------------ */

/**
 * Greek Esther template choices. The picker that resolves a value is built in WP-002. The dialog
 * only knows it has to ask via the `onOpenEstherPicker` callback.
 */
export type EstherTemplate = 'lxx' | 'vulgate' | 'modern_scholars';

/* ------------------------------------------------------------------ */
/* Localization keys                                                  */
/* ------------------------------------------------------------------ */

/**
 * Localization key of the tab title for a project. Shared by the WebView provider's opening title
 * and the WebView's updates on a project switch, so the two cannot drift.
 */
export const MANAGE_BOOKS_TITLE_WITH_PROJECT_KEY = '%manageBooks_dialog_titleWithProject%';

/**
 * All localization keys consumed by `ManageBooksDialog`. Pass to `useLocalizedStrings` to obtain a
 * `ManageBooksDialogLocalizedStrings` map and forward it via the `localizedStrings` prop.
 */
export const MANAGE_BOOKS_DIALOG_STRING_KEYS = Object.freeze([
  // Header & dialog frame
  '%manageBooks_dialog_title%',
  '%manageBooks_header_projectLabel%',
  '%manageBooks_header_subtitle%',
  '%manageBooks_header_subtitleNoVersification%',
  // The header subtitle's `{2}` placeholder resolves to one of these localized versification names
  // via `versificationLabelKey()` (not the raw numeric `ScrVersType` enum value); the surrounding
  // template appends "Versification" so the final reads e.g. "{0} books in {1} ⋅ English
  // Versification".
  '%manageBooks_versification_original%',
  '%manageBooks_versification_septuagint%',
  '%manageBooks_versification_vulgate%',
  '%manageBooks_versification_english%',
  '%manageBooks_versification_russianProtestant%',
  '%manageBooks_versification_russianOrthodox%',
  '%manageBooks_versification_unknown%',
  // View-mode cross-launch buttons
  '%manageBooks_view_openScrRefSettings%',
  '%manageBooks_view_openProjectCanons%',
  '%manageBooks_view_openRegistry%',
  // Create-mode method picker
  '%manageBooks_create_method_empty%',
  '%manageBooks_create_method_chapterVerse%',
  '%manageBooks_create_method_chapterVerse_disabledTooltip%',
  '%manageBooks_create_method_referenceText%',
  '%manageBooks_create_referenceProjectPlaceholder%',
  '%manageBooks_create_basedOnInfo%',
  // In Create > Based on, books that do not exist in the reference project are disabled in the grid
  // with this tooltip ("Not in {0}", where {0} is the reference project's shortName).
  '%manageBooks_create_book_notInReference%',
  // Copy mode
  '%manageBooks_copy_fromLabel%',
  '%manageBooks_copy_sourcePlaceholder%',
  '%manageBooks_copy_emptyState_chooseSource%',
  '%manageBooks_copy_emptyState_loading%',
  '%manageBooks_copy_emptyState_loadingSource%',
  '%manageBooks_copy_emptyState_noBooks%',
  // Copy overwrite confirm
  '%manageBooks_copy_confirmTitle%',
  '%manageBooks_copy_confirmBodyWithBooks_one%',
  '%manageBooks_copy_confirmBodyWithBooks_other%',
  '%manageBooks_copy_confirmReplace%',
  '%manageBooks_copy_confirmCancel%',
  // Copy gets the same 3-way conflict prompt as Import.
  '%manageBooks_copy_onlyNonExistingChapters%',
  // Per-action empty states
  '%manageBooks_create_emptyState_allPresent%',
  '%manageBooks_delete_emptyState_noBooks%',
  '%manageBooks_filter_emptyState%',
  '%manageBooks_filter_clearButton%',
  // Filter bar
  '%manageBooks_filter_placeholder%',
  '%manageBooks_filter_books%',
  '%manageBooks_genericError%',
  '%manageBooks_projectSelector_versificationSectionHeading%',
  '%manageBooks_projectSelector_versificationUnknownSectionHeading%',
  // Create "Based on" disabled-row tooltip. A core string, so it lives in core's localization
  // files rather than this extension's.
  '%restrictedModelOrBaseText_disabledReason%',
  // Section headings for the built-in `type` grouping in the manage-books project pickers. The
  // wire carries the raw PT9 `ProjectType` enum value with no display name, so the web view maps
  // each value onto one of these keys consumer-side.
  '%manageBooks_projectType_Auxiliary%',
  '%manageBooks_projectType_BackTranslation%',
  '%manageBooks_projectType_ConsultantNotes%',
  '%manageBooks_projectType_Daughter%',
  '%manageBooks_projectType_Standard%',
  '%manageBooks_projectType_StudyBible%',
  '%manageBooks_projectType_StudyBibleAdditions%',
  '%manageBooks_projectType_TransliterationManual%',
  '%manageBooks_projectType_TransliterationWithEncoder%',
  '%manageBooks_filter_count%',
  '%manageBooks_filter_zero%',
  '%manageBooks_filter_state_all%',
  '%manageBooks_filter_state_new%',
  '%manageBooks_filter_state_existing%',
  '%manageBooks_filter_state_newer%',
  '%manageBooks_filter_state_older%',
  '%manageBooks_filter_state_same%',
  '%manageBooks_filter_state_undetermined%',
  // The View / Import presence-filter chip rows were replaced with a single Filter-icon button that
  // opens a DropdownMenu of radio items. These two strings localize the trigger's aria-label/title
  // and the menu's section header.
  '%manageBooks_filter_buttonAriaLabel%',
  '%manageBooks_filter_menuLabel%',
  // Selection / book grid
  '%manageBooks_selection_selectAll%',
  '%manageBooks_selection_xSelected%',
  '%manageBooks_selection_selectBook%',
  '%manageBooks_selection_announcement%',
  '%manageBooks_grid_label%',
  // BookGridSelector chrome (canon / status grouping, group select-all)
  '%manageBooks_grid_groupBy_label%',
  '%manageBooks_grid_groupBy_canon%',
  '%manageBooks_grid_groupBy_status%',
  '%manageBooks_grid_groupBy_none%',
  '%manageBooks_grid_canonGroup_OT%',
  '%manageBooks_grid_canonGroup_NT%',
  '%manageBooks_grid_canonGroup_DC%',
  '%manageBooks_grid_canonGroup_Extra%',
  '%manageBooks_grid_statusGroup_inProject%',
  '%manageBooks_grid_statusGroup_notInProject%',
  '%manageBooks_grid_statusGroup_newer%',
  '%manageBooks_grid_statusGroup_older%',
  '%manageBooks_grid_statusGroup_new%',
  '%manageBooks_grid_statusGroup_same%',
  '%manageBooks_grid_outOfScope%',
  '%manageBooks_grid_untracked%',
  '%manageBooks_grid_selectAll%',
  // View-mode shared stub label
  '%manageBooks_view_compareVersions_label%',
  '%manageBooks_view_disabledStub_notYetAvailable_2%',
  // Import flow
  '%manageBooks_import_choose%',
  '%manageBooks_import_addMore%',
  '%manageBooks_import_clearFiles%',
  '%manageBooks_import_filesMatched_one%',
  '%manageBooks_import_filesMatched_other%',
  '%manageBooks_import_unmatchedOne%',
  '%manageBooks_import_unmatchedMany%',
  '%manageBooks_import_conflictTitle%',
  '%manageBooks_import_conflictBody%',
  '%manageBooks_import_conflictBody2%',
  '%manageBooks_import_conflictCancel%',
  '%manageBooks_import_replaceEntireBooks%',
  '%manageBooks_import_onlyNonExistingChapters%',
  '%manageBooks_import_usxConfirmTitle%',
  '%manageBooks_import_usxConfirmBody%',
  '%manageBooks_import_usxConfirmAccept%',
  '%manageBooks_import_usxConfirmCancel%',
  '%manageBooks_import_overlapTitle%',
  '%manageBooks_import_overlapBody%',
  '%manageBooks_import_overlapDismiss%',
  // Import grid renders an empty body until the user attaches files; this is the empty-state
  // message that replaces the previous "all books in canon" universe.
  '%manageBooks_import_emptyState_addFiles%',
  // Delete confirm
  '%manageBooks_delete_confirmTitle%',
  '%manageBooks_delete_confirmBodyPartial%',
  '%manageBooks_delete_confirmBodyAll%',
  '%manageBooks_delete_confirmBodySharedSendReceive_2%',
  '%manageBooks_delete_confirmBodyAllShared_2%',
  '%manageBooks_delete_confirmBodyPartialVersionHistory%',
  '%manageBooks_delete_confirmBodyAllVersionHistory%',
  '%manageBooks_delete_confirmBodySharedVersionHistory%',
  '%manageBooks_delete_confirmBodyAllSharedVersionHistory%',
  '%manageBooks_delete_confirmCancel%',
  '%manageBooks_delete_confirmAccept%',
  // runDelete refreshes the destination book set before issuing the delete; if the user's
  // selection contains books that have already been removed in another tab/window, this localized
  // warning surfaces the skipped count via a sonner toast.
  '%manageBooks_delete_alreadyDeletedWarning%',
  // Create prompts (versification / missing model books)
  '%manageBooks_create_versificationMismatchTitle%',
  '%manageBooks_create_versificationMismatchBody%',
  '%manageBooks_create_missingModelBooksTitle%',
  '%manageBooks_create_missingModelBooksBody%',
  '%manageBooks_prompt_continue%',
  '%manageBooks_prompt_cancel%',
  // Footer
  '%manageBooks_footer_summary_view%',
  '%manageBooks_footer_summary_create_empty%',
  '%manageBooks_footer_summary_create_chapterVerse%',
  '%manageBooks_footer_summary_create_fromTemplate_with%',
  '%manageBooks_footer_summary_create_fromTemplate_without%',
  '%manageBooks_footer_summary_delete%',
  '%manageBooks_footer_summary_copy_with%',
  '%manageBooks_footer_summary_copy_without%',
  '%manageBooks_footer_summary_import%',
  '%manageBooks_footer_apply_create%',
  '%manageBooks_footer_apply_create_one%',
  '%manageBooks_footer_apply_create_many%',
  '%manageBooks_footer_apply_delete%',
  '%manageBooks_footer_apply_delete_one%',
  '%manageBooks_footer_apply_delete_many%',
  '%manageBooks_footer_apply_copy%',
  '%manageBooks_footer_apply_copy_one%',
  '%manageBooks_footer_apply_copy_many%',
  '%manageBooks_footer_apply_import%',
  '%manageBooks_footer_apply_import_one%',
  '%manageBooks_footer_apply_import_many%',
  '%manageBooks_footer_disabledTooltip_chooseSource%',
  '%manageBooks_footer_disabledTooltip_chooseReference%',
  '%manageBooks_footer_disabledTooltip_selectBook%',
  '%manageBooks_footer_disabledTooltip_addFile%',
  '%manageBooks_footer_enabledTooltip_create_empty%',
  '%manageBooks_footer_enabledTooltip_create_chapterVerse%',
  '%manageBooks_footer_enabledTooltip_create_fromTemplate%',
  '%manageBooks_footer_enabledTooltip_copy%',
  '%manageBooks_footer_loading%',
  '%manageBooks_footer_loading_create%',
  '%manageBooks_footer_loading_delete%',
  '%manageBooks_footer_loading_copy%',
  '%manageBooks_footer_loading_import%',
  // Existing backend keys directly referenced by in-dialog prompts (B2)
  '%manageBooks_create_warningModelMissingBooks%',
  '%manageBooks_create_errorVersificationMismatch%',
  '%manageBooks_import_errorOverlappingFiles%',
  // (The DEF-UI-007/008 cross-launch toast key and the DEF-UI-009 file-picker
  // toast key were retired in Phase 3 UI Decision 28, 2026-05-04, when those
  // stubs converged on disabled+tooltip via the new shared key declared earlier
  // in this tuple.)
  // Sidebar (rebuild — ViewListSelect layout, 2026-05-02)
  '%manageBooks_sidebar_heading%',
  '%manageBooks_sidebar_projectPlaceholder%',
  '%manageBooks_sidebar_show_label%',
  '%manageBooks_sidebar_show_subtitle%',
  '%manageBooks_sidebar_create_label%',
  '%manageBooks_sidebar_create_subtitle%',
  '%manageBooks_sidebar_copy_label%',
  '%manageBooks_sidebar_copy_subtitle%',
  '%manageBooks_sidebar_import_label%',
  '%manageBooks_sidebar_import_subtitle%',
  '%manageBooks_sidebar_delete_label%',
  '%manageBooks_sidebar_delete_subtitle%',
  // Read-only target — Create / Copy / Import / Delete are disabled when the active project is
  // not editable. The localized string is the tooltip body. `{0}` is the project's short name.
  '%manageBooks_sidebar_readOnlyTooltip%',
  // Disabled future sections (DEF-UI-011/012/013)
  '%manageBooks_progressTracking_label%',
  '%manageBooks_progressTracking_subtitle%',
  '%manageBooks_progressTracking_notYetAvailable_2%',
  '%manageBooks_bookNames_label%',
  '%manageBooks_bookNames_subtitle%',
  '%manageBooks_bookNames_notYetAvailable_2%',
] as const);

/** Localized strings consumed by `ManageBooksDialog`. */
export type ManageBooksDialogLocalizedStrings = {
  [key in (typeof MANAGE_BOOKS_DIALOG_STRING_KEYS)[number]]?: string;
};
