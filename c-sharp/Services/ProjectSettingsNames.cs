namespace Paranext.DataProvider.Services;

public sealed class ProjectSettingsNames
{
    public const string PB_BOOKS_PRESENT = "platformScripture.booksPresent";
    public const string PT_BOOKS_PRESENT = "BooksPresent";

    public const string PB_NAME = "platform.name";
    public const string PT_NAME = "Name";

    public const string PB_FULL_NAME = "platform.fullName";
    public const string PT_FULL_NAME = "FullName";

    public const string PB_LANGUAGE = "platform.language";
    public const string PT_LANGUAGE = "Language";

    public const string PB_LANGUAGE_TAG = "platform.languageTag";
    public const string PT_LANGUAGE_TAG = "LanguageTag";

    /// <summary>
    /// Paratext-only: the raw colon-delimited language id storage ("code:script:region:variant",
    /// e.g. "en:::"). Not mapped to a <c>platform.*</c> setting. Read directly during project
    /// enumeration to derive <c>platform.languageTag</c> without going through the
    /// <c>ProjectSettings.LanguageID</c> getter, which resolves-and-persists for legacy projects
    /// (see <c>ScrTextExtensions.GetLanguageTag</c>).
    /// </summary>
    public const string PT_LANGUAGE_ISO_CODE = "LanguageIsoCode";

    public const string PB_VERSIFICATION = "platformScripture.versification";
    public const string PT_VERSIFICATION = "Versification";

    public const string PB_IS_EDITABLE = "platform.isEditable";
    public const string PT_IS_EDITABLE = "Editable";

    /// <summary>
    /// Whether the project has been published as a read-only reference / resource. This is a
    /// computed, read-only setting — it is not stored in Settings.xml. Intentionally NOT included
    /// in s_platformBibleToParatextSettingsNames because no Paratext setting name maps to it; the
    /// value is computed by ParatextProjectDataProvider's get-setting branch.
    /// </summary>
    public const string PB_IS_PUBLISHED = "platform.isPublished";

    /// <summary>
    /// Whether the project is registered with the Paratext Registry. A computed, read-only setting
    /// with no Paratext setting name, like <see cref="PB_IS_PUBLISHED"/>.
    /// </summary>
    public const string PB_IS_REGISTERED = "platform.isRegistered";

    /// <summary>
    /// Whether the current user has the administrator role on the project. A computed, read-only
    /// setting with no Paratext setting name, like <see cref="PB_IS_PUBLISHED"/>.
    /// </summary>
    public const string PB_IS_CURRENT_USER_ADMINISTRATOR = "platform.isCurrentUserAdministrator";

    /// <summary>
    /// The copyright notice to show when the project is opened (see <c>CopyrightNotice</c>). This
    /// is a computed, read-only setting derived from the project's Copyright, full name and DBL id.
    /// Intentionally NOT included in s_platformBibleToParatextSettingsNames because no Paratext
    /// setting name maps to it.
    /// </summary>
    public const string PB_COPYRIGHT_NOTICE = "platformScripture.copyrightNotice";

    /// <summary>
    /// The project's Number settings as one object (see <c>NumberSettings</c>), read and saved
    /// through ParatextData's typed project settings. Settings.xml keeps them under several keys,
    /// so this is intentionally NOT included in s_platformBibleToParatextSettingsNames; each of
    /// those keys can still be read and written on its own by its Settings.xml name.
    /// </summary>
    public const string PB_NUMBER_SETTINGS = "platformScripture.numberSettings";

    /// <summary>
    /// The project's Paratext project type: the internal value of <c>TranslationInfo.Type</c>
    /// (e.g. "Standard", "BackTranslation", "Daughter"), except that "Resource", which
    /// ParatextData reports for a published Standard project, reads as "Standard". A computed,
    /// read-only setting: Settings.xml stores the type and the base project together in one
    /// <c>TranslationInfo</c> value, so no Paratext setting name maps to the type alone.
    /// </summary>
    public const string PB_PARATEXT_PROJECT_TYPE = "platformScripture.paratextProjectType";

    /// <summary>
    /// The id of the project this one is based on (<c>TranslationInfo.BaseProjectGuid</c>), in the
    /// uppercase form of PAPI project ids. An empty string when the project's type is not a derived
    /// type or <c>TranslationInfo</c> names the base only by its short name (no GUID). A computed,
    /// read-only setting, like <see cref="PB_PARATEXT_PROJECT_TYPE"/>. The GUID alone: unlike
    /// <c>TranslationInformation.IsDerivedFrom</c>, it does not check the stored short name against
    /// the base project's, and it is not the id a base installed as a published resource gets,
    /// which adds a resource suffix to the GUID.
    /// </summary>
    public const string PB_PARATEXT_BASE_PROJECT_ID = "platformScripture.paratextBaseProjectId";

    public const string PB_TEXT_DIRECTION = "platform.textDirection";
    public const string PT_TEXT_DIRECTION = "TextDirection";

    public const string PB_VALID_CHARACTERS = "platformScripture.validCharacters";
    public const string PT_VALID_CHARACTERS = "ValidCharacters";

    public const string PB_INVALID_CHARACTERS = "platformScripture.invalidCharacters";
    public const string PT_INVALID_CHARACTERS = "InvalidCharacters";

    public const string PB_REPEATABLE_WORDS = "platformScripture.repeatableWords";
    public const string PT_REPEATABLE_WORDS = "RepeatableWords";

    public const string PB_NONREPEATABLE_WORDS = "platformScripture.nonRepeatableWords";
    public const string PT_NONREPEATABLE_WORDS = "NonRepeatableWords";

    /// <summary>
    /// Content of the character class for base (word-forming) characters, derived from
    /// CharacterCategorizer.BaseCharacterRegex. This is a computed, read-only setting — it
    /// is not stored in Settings.xml. The value is a regex character class body (the content that
    /// goes inside '[]') and is safe for use in JavaScript/ECMAScript regex with the 'u' flag
    /// </summary>
    public const string PB_BASE_CHARACTER_CLASS_REGEX = "platformScripture.baseCharacterClassRegex";
    public const string PT_BASE_CHARACTER_CLASS_REGEX = "BaseCharacterClassRegex";

    /// <summary>
    /// Content of the character class for diacritic (combining/modifier) characters, derived from
    /// CharacterCategorizer.DiacriticCharacterRegex. This is a computed, read-only setting — it
    /// is not stored in Settings.xml. The value is a regex character class body safe for use in
    /// ECMAScript (JavaScript) regex with the 'u' flag.
    /// </summary>
    public const string PB_DIACRITIC_CHARACTER_CLASS_REGEX =
        "platformScripture.diacriticCharacterClassRegex";
    public const string PT_DIACRITIC_CHARACTER_CLASS_REGEX = "DiacriticCharacterClassRegex";

    /// <summary>
    /// Regex pattern for word-medial characters (characters that can appear inside a word but not
    /// at its boundary), derived from CharacterCategorizer.WordMedialRegex. This is a computed,
    /// read-only setting — it is not stored in Settings.xml. Unlike the base/diacritic class bodies
    /// above, this is a full regex pattern (not wrapped in '[]') and is used as an alternation in
    /// word-boundary assertions. May be an empty string for scripts with no word-medial characters.
    /// The value is safe for use in ECMAScript (JavaScript) regex with the 'u' flag (C#-specific
    /// identity escapes like '\-' are converted to their hex equivalents, e.g. '\x2D').
    /// </summary>
    public const string PB_WORD_MEDIAL_CHARACTER_REGEX =
        "platformScripture.wordMedialCharacterRegex";
    public const string PT_WORD_MEDIAL_CHARACTER_REGEX = "WordMedialCharacterRegex";

    /// <summary>
    /// Regex pattern that matches word-break sequences (whitespace and any project-specified
    /// word-break characters), derived from CharacterCategorizer.WordBreakRegex. This is a
    /// computed, read-only setting — it is not stored in Settings.xml. The value is safe for use
    /// in ECMAScript (JavaScript) regex with the 'u' flag (C#-specific identity escapes like '\-'
    /// are converted to their hex equivalents, e.g. '\x2D').
    /// </summary>
    public const string PB_WORD_BREAK_REGEX = "platformScripture.wordBreakRegex";
    public const string PT_WORD_BREAK_REGEX = "WordBreakRegex";

    /// <summary>
    /// The letters of the project's language as Paratext pairs them: each entry of the character
    /// lines in its language settings (<c>ScrLanguage.CharacterLines</c>), split on
    /// <c>ScrLanguage.defaultSeparator</c>. This is a computed, read-only setting — the character
    /// lines are in the project's LDML file, not Settings.xml. Empty when the language defines its
    /// sort order with ICU rules, which have no character lines.
    /// </summary>
    public const string PB_LETTER_PAIRS = "platformScripture.letterPairs";

    /// <summary>
    /// Whether the project allows invisible characters (e.g. NBSP) to appear literally in USFM.
    /// When false (the default), Paratext replaces NBSP (U+00A0) with tilde (~) when writing USFM,
    /// so ~ in USFM represents a non-breaking space. When true, the actual invisible character is
    /// preserved and ~ is a literal tilde.
    /// </summary>
    public const string PB_ALLOW_INVISIBLE_CHARACTERS =
        "platformScripture.allowInvisibleCharacters";
    public const string PT_ALLOW_INVISIBLE_CHARACTERS = "AllowInvisibleChars";

    public const string PB_MODEL_TEXTS = "platformScripture.modelTexts";
    public const string PT_MODEL_TEXTS = "ModelTexts";

    public const string PB_REFERENCED_PROJECTS_AND_RESOURCES =
        "platformScripture.referencedProjectsAndResources";
    public const string PT_REFERENCED_PROJECTS_AND_RESOURCES = "ReferencedProjectsAndResources";

    /// <summary>
    /// Whether the paragraph/verse structure of this project is protected from changes. A project
    /// Admin may define a structure for the translated Scripture text or adopt the structure of a
    /// model text to provide consistency and ensure the acceptability of the published text. When
    /// true, other team members cannot change the structure of the translated text. The Admin can
    /// set this to false to temporarily allow structural changes. Stored in Paratext's Settings.xml
    /// as "StructureProtected".
    /// </summary>
    public const string PB_STRUCTURE_PROTECTED = "platformScripture.structureProtected";
    public const string PT_STRUCTURE_PROTECTED = "StructureProtected";

    /// <summary>
    /// The active tab identifier chosen by a project admin for the shared layout. Stored in
    /// Paratext's Settings.xml as "SharedLayoutDefaultTab".
    /// </summary>
    public const string PB_SHARED_LAYOUT_DEFAULT_TAB = "platformScripture.sharedLayoutDefaultTab";
    public const string PT_SHARED_LAYOUT_DEFAULT_TAB = "SharedLayoutDefaultTab";

    /// <summary>
    /// The separator string Paratext inserts between chapter and verse numbers when formatting a
    /// Scripture reference (e.g. the ":" in "Mt 1:3" — an illustration of where the separator
    /// appears, not the default value). Stored in Settings.xml as "ChapterVerseSeparator";
    /// Paratext's default is "." (see ProjectSettings.ChapterVerseSeparator).
    /// </summary>
    public const string PB_CHAPTER_VERSE_SEPARATOR = "platformScripture.chapterVerseSeparator";
    public const string PT_CHAPTER_VERSE_SEPARATOR = "ChapterVerseSeparator";

    /// <summary>
    /// The separator string Paratext inserts between the start and end verse numbers of a verse
    /// range (e.g. the "-" in "Mt 1:3-5"). Stored in Settings.xml as "RangeIndicator" (Paratext's
    /// C# property is named VerseRangeSeparator, but the underlying Settings.xml tag and Setting
    /// enum member are RangeIndicator).
    /// </summary>
    public const string PB_VERSE_RANGE_SEPARATOR = "platformScripture.verseRangeSeparator";
    public const string PT_VERSE_RANGE_SEPARATOR = "RangeIndicator";

    /// <summary>
    /// The default caller character Paratext assigns to newly inserted footnotes (\f). Stored in
    /// Settings.xml as "DefaultFootnoteCaller".
    /// </summary>
    public const string PB_DEFAULT_FOOTNOTE_CALLER = "platformScripture.defaultFootnoteCaller";
    public const string PT_DEFAULT_FOOTNOTE_CALLER = "DefaultFootnoteCaller";

    /// <summary>
    /// The default caller character Paratext assigns to newly inserted cross-references (\x).
    /// Stored in Settings.xml as "DefaultCrossRefCaller".
    /// </summary>
    public const string PB_DEFAULT_CROSS_REF_CALLER = "platformScripture.defaultCrossRefCaller";
    public const string PT_DEFAULT_CROSS_REF_CALLER = "DefaultCrossRefCaller";

    /// <summary>
    /// The auto-generated footnote caller sequence for the project's LANGUAGE: a space-separated
    /// character-set string (e.g. "a b c ... z"), possibly empty. LANGUAGE-backed — it reads the
    /// writing system's character set via ScrLanguage.FootnoteCallers (Paratext repo,
    /// ParatextData/Languages/ScrLanguage.cs:290-300), NOT a Settings.xml tag — so it is
    /// intentionally not in s_platformBibleToParatextSettingsNames; ParatextProjectDataProvider
    /// serves it from ScrText.Language, and it is read-only through the settings surface (like
    /// platform.textDirection). Empty means "no sequence defined": consumers apply PT9's own
    /// fallback of a-z (UsfmXsltExtensions.GetNthCaller).
    /// </summary>
    public const string PB_FOOTNOTE_CALLERS = "platformScripture.footnoteCallers";

    /// <summary>
    /// The auto-generated cross-reference caller sequence for the project's LANGUAGE: a
    /// space-separated character-set string, possibly empty. LANGUAGE-backed
    /// (ScrLanguage.CrossReferenceCallers character set), NOT a Settings.xml tag — see
    /// PB_FOOTNOTE_CALLERS. Empty means "no sequence defined": consumers apply PT9's own fallback
    /// of "†" (ViewUsfmXhtmlConverter.cs:73-74).
    /// </summary>
    public const string PB_CROSS_REF_CALLERS = "platformScripture.crossRefCallers";

    /// <summary>
    /// Paratext setting names that are either T or F and need to be converted to booleans
    /// </summary>
    private static readonly HashSet<string> s_ptSettingBooleans =
    [
        "Editable",
        "MatchBasedOnStems",
        "AllowReadAccess",
        "AllowSharingWithSLDR",
        "AllowInvisibleChars",
        "StructureProtected",
    ];

    // Make sure this dictionary gets updated whenever new settings are added
    private static readonly Dictionary<string, string> s_platformBibleToParatextSettingsNames =
        new()
        {
            { PB_BOOKS_PRESENT, PT_BOOKS_PRESENT },
            { PB_FULL_NAME, PT_FULL_NAME },
            { PB_LANGUAGE, PT_LANGUAGE },
            { PB_LANGUAGE_TAG, PT_LANGUAGE_TAG },
            { PB_NAME, PT_NAME },
            { PB_VERSIFICATION, PT_VERSIFICATION },
            { PB_IS_EDITABLE, PT_IS_EDITABLE },
            { PB_TEXT_DIRECTION, PT_TEXT_DIRECTION },
            { PB_VALID_CHARACTERS, PT_VALID_CHARACTERS },
            { PB_INVALID_CHARACTERS, PT_INVALID_CHARACTERS },
            { PB_REPEATABLE_WORDS, PT_REPEATABLE_WORDS },
            { PB_NONREPEATABLE_WORDS, PT_NONREPEATABLE_WORDS },
            { PB_BASE_CHARACTER_CLASS_REGEX, PT_BASE_CHARACTER_CLASS_REGEX },
            { PB_DIACRITIC_CHARACTER_CLASS_REGEX, PT_DIACRITIC_CHARACTER_CLASS_REGEX },
            { PB_WORD_MEDIAL_CHARACTER_REGEX, PT_WORD_MEDIAL_CHARACTER_REGEX },
            { PB_WORD_BREAK_REGEX, PT_WORD_BREAK_REGEX },
            { PB_ALLOW_INVISIBLE_CHARACTERS, PT_ALLOW_INVISIBLE_CHARACTERS },
            { PB_MODEL_TEXTS, PT_MODEL_TEXTS },
            { PB_REFERENCED_PROJECTS_AND_RESOURCES, PT_REFERENCED_PROJECTS_AND_RESOURCES },
            { PB_STRUCTURE_PROTECTED, PT_STRUCTURE_PROTECTED },
            { PB_SHARED_LAYOUT_DEFAULT_TAB, PT_SHARED_LAYOUT_DEFAULT_TAB },
            { PB_CHAPTER_VERSE_SEPARATOR, PT_CHAPTER_VERSE_SEPARATOR },
            { PB_VERSE_RANGE_SEPARATOR, PT_VERSE_RANGE_SEPARATOR },
            { PB_DEFAULT_FOOTNOTE_CALLER, PT_DEFAULT_FOOTNOTE_CALLER },
            { PB_DEFAULT_CROSS_REF_CALLER, PT_DEFAULT_CROSS_REF_CALLER },
        };

    private static readonly Dictionary<string, string> s_paratextToPlatformBibleSettingsNames =
        s_platformBibleToParatextSettingsNames.ToDictionary((i) => i.Value, (i) => i.Key);

    /// <summary>
    /// Convert project setting names from Platform.Bible terminology to Paratext terminology
    /// </summary>
    /// <param name="pbSettingName">Setting name in Platform.Bible terminology</param>
    /// <returns>Setting name in Paratext terminology if a mapping exists</returns>
    public static string? GetParatextSettingNameFromPlatformBibleSettingName(string pbSettingName)
    {
        return s_platformBibleToParatextSettingsNames.TryGetValue(pbSettingName, out string? retVal)
            ? retVal
            : null;
    }

    /// <summary>
    /// Convert project setting names from Paratext terminology to Platform.Bible terminology
    /// </summary>
    /// <param name="ptSettingName">Setting name in Paratext terminology</param>
    /// <returns>Setting name in Platform.Bible terminology if a mapping exists</returns>
    public static string? GetPlatformBibleSettingNameFromParatextSettingName(string ptSettingName)
    {
        return s_paratextToPlatformBibleSettingsNames.TryGetValue(ptSettingName, out string? retVal)
            ? retVal
            : null;
    }

    /// <summary>
    /// Determines whether a Paratext Setting is expected to be a boolean ("T" or "F" only)
    /// </summary>
    /// <param name="ptSettingName"></param>
    /// <returns></returns>
    public static bool IsParatextSettingABoolean(string ptSettingName)
    {
        return s_ptSettingBooleans.Contains(ptSettingName);
    }

    /// <summary>
    /// Parses a raw Paratext boolean setting value: "T"/"TRUE" and "F"/"FALSE"
    /// (case-insensitive). This is the single shared parser for such values; each caller applies
    /// its own malformed-value policy on a false return (e.g. the project setting getter throws,
    /// the setter refuses to write, metadata enumeration falls back to a default).
    /// </summary>
    /// <param name="rawValue">Raw setting value to parse; null is treated as a malformed
    /// (non-boolean) value.</param>
    /// <param name="value">The parsed boolean; false when parsing failed</param>
    /// <returns>True if <paramref name="rawValue"/> was a well-formed boolean value</returns>
    public static bool TryParseParatextBoolean(string? rawValue, out bool value)
    {
        switch (rawValue?.ToUpperInvariant())
        {
            case "T"
            or "TRUE":
                value = true;
                return true;
            case "F"
            or "FALSE":
                value = false;
                return true;
            default:
                value = false;
                return false;
        }
    }

    /// <summary>
    /// Raw Paratext settings that back <c>ProjectMetadata</c>'s display fields (see
    /// <c>ScrTextExtensions.GetProjectDetails</c>): name, fullName, language, languageTag, isEditable.
    /// A write to one of these changes what the project picker / Home lists show, so the project
    /// setting setter emits <c>LocalParatextProjects.PROJECTS_CHANGED_EVENT_TYPE</c> when one of them
    /// changes. (isPublished has no writable backing setting - it is computed from
    /// <c>IsResourceProject</c> - so it is not listed.)
    /// </summary>
    private static readonly HashSet<string> s_projectMetadataDisplaySettings =
    [
        PT_NAME,
        PT_FULL_NAME,
        PT_LANGUAGE,
        PT_LANGUAGE_ISO_CODE,
        PT_IS_EDITABLE,
    ];

    /// <summary>
    /// Whether writing <paramref name="ptSettingName"/> changes a project's display metadata (see
    /// <see cref="s_projectMetadataDisplaySettings"/>), i.e. whether the project-list caches should
    /// be invalidated after the write.
    /// </summary>
    public static bool IsProjectMetadataDisplaySetting(string ptSettingName)
    {
        return s_projectMetadataDisplaySettings.Contains(ptSettingName);
    }
}
