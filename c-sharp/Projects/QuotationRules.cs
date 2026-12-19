using System.Text.Json;
using System.Text.Json.Serialization;
using System.Xml;
using Paranext.DataProvider.JsonUtils;
using Paratext.Data;
using Paratext.Data.ProjectSettingsAccess;

namespace Paranext.DataProvider.Projects;

/// <summary>
/// The project's Quotation rules, which tell the Quotations check how the project marks
/// quotations: the value of the <c>platformScripture.quotationRules</c> project setting.
/// </summary>
public sealed record QuotationRules
{
    /// <summary>
    /// Why a save is refused on a Study Bible Additions project: its Quotations check uses its base
    /// project's Quotation rules
    /// </summary>
    public const string StudyBibleAdditionsRefusal =
        "A Study Bible Additions project uses its base project's Quotation rules, so they can't be saved in it.";

    private const char TypeSeparator = ',';

    private const int LevelCount = 3;

    // A null where the type allows none is refused, as a missing part is
    private static readonly JsonSerializerOptions s_jsonOptions =
        new(SerializationOptions.CreateSerializationOptions())
        {
            RespectNullableAnnotations = true,
        };

    /// <summary>
    /// The marks of quotes, quotes within quotes, and quotes within those, in that order
    /// </summary>
    public required IReadOnlyList<QuotationLevel> Levels { get; init; }

    /// <summary>
    /// Whether the project stores its first level: its marks, or <c>none</c> where quotation marks
    /// are not used. False where it stores neither, as where the Quotation rules were never set up:
    /// the first level then reads empty, as it does where quotation marks are not used.
    /// </summary>
    public required bool FirstLevelStored { get; init; }

    /// <summary>The paragraph markers where a continuing mark is required, separated by spaces</summary>
    public required string ContinueAt { get; init; }

    /// <summary>Whether a closing quote closes all inner-level quotes</summary>
    public required bool ClosesAllLevels { get; init; }

    /// <summary>Whether to list all quote marks near any Quotations check error</summary>
    public required bool ListAllMarksNearErrors { get; init; }

    /// <summary>The spaces used with the quote marks</summary>
    public required QuotationSpaces Spaces { get; init; }

    /// <summary>The settings of the Quotation types check</summary>
    public required QuotationTypeSettings QuotationTypes { get; init; }

    /// <summary>Whether the rules apply in footnote citations</summary>
    public required bool ApplyInFootnoteCitations { get; init; }

    /// <summary>
    /// Reads the project's Quotation rules: for a Study Bible Additions project, its base
    /// project's, which are the ones its Quotations check uses
    /// </summary>
    public static QuotationRules FromScrText(ScrText scrText)
    {
        ProjectSettings settings = scrText.SettingsScrText.Settings;
        QuoteMarks quotes = settings.Quotes;
        return new QuotationRules
        {
            Levels =
            [
                // A project that uses no quotation marks stores "none" as its first opening mark
                new QuotationLevel
                {
                    Open = quotes.Begin == QuoteMarks.NoQuotesSet ? "" : quotes.BeginWithAlt,
                    Continuer = settings.Continuer.ToString(),
                    Close = quotes.EndWithAlt,
                },
                ReadLevel(settings.InnerQuotes, settings.InnerContinuer),
                ReadLevel(settings.InnerInnerQuotes, settings.InnerInnerContinuer),
            ],
            FirstLevelStored = quotes.Begin != "" || quotes.End != "",
            ContinueAt = settings.ContinueAt,
            ClosesAllLevels = settings.QuoteClosesAllQuoteLevels,
            ListAllMarksNearErrors = settings.VerboseQuotes,
            Spaces = new QuotationSpaces
            {
                FirstLevel = settings.QuoteFirstLevelSpace,
                SecondLevel = settings.QuoteSecondLevelSpace,
                ThirdLevel = settings.QuoteThirdLevelSpace,
            },
            QuotationTypes = new QuotationTypeSettings
            {
                Option = settings.QuotationTypesOption,
                CheckEnabled = settings.QuoteTypesCheckEnabled,
                Expected = ReadTypes(settings.ExpectedQuoteTypes),
                Unexpected = ReadTypes(settings.UnexpectedQuoteTypes),
            },
            ApplyInFootnoteCitations = settings.ApplyQuoteRulesInFootnoteCitations,
        };
    }

    /// <summary>
    /// Reads the rules from a <c>platformScripture.quotationRules</c> value. Every part must be
    /// present, so that a malformed value is refused before anything is written.
    /// </summary>
    public static QuotationRules Parse(object? value)
    {
        QuotationRules? parsed;
        try
        {
            parsed = JsonSerializer.Deserialize<QuotationRules>(
                value?.ToString() ?? "null",
                s_jsonOptions
            );
        }
        catch (JsonException ex)
        {
            throw new InvalidDataException(
                $"The Quotation rules could not be read: {ex.Message}",
                ex
            );
        }
        QuotationRules rules =
            parsed ?? throw new InvalidDataException("The Quotation rules must not be null.");
        if (rules.Levels.Count != LevelCount || rules.Levels.Any(level => level is null))
            throw new InvalidDataException($"The Quotation rules must have {LevelCount} levels.");
        // A null type would be stored as an empty name
        if (
            rules.QuotationTypes.Expected.Any(type => type is null)
            || rules.QuotationTypes.Unexpected.Any(type => type is null)
        )
            throw new InvalidDataException("A quotation type must not be null.");
        if (!Enum.IsDefined(rules.QuotationTypes.Option))
            throw new InvalidDataException(
                $"The quotation types option {rules.QuotationTypes.Option} is not one Paratext knows."
            );
        // Paratext stores each list of types as one comma-separated string
        if (
            rules
                .QuotationTypes.Expected.Concat(rules.QuotationTypes.Unexpected)
                .Any(type => type.Length == 0 || type.Contains(TypeSeparator))
        )
            throw new InvalidDataException(
                $"A quotation type's name must not be empty or hold '{TypeSeparator}'."
            );
        IEnumerable<string?> text =
        [
            .. rules.Levels.SelectMany(level => new[] { level.Open, level.Continuer, level.Close }),
            rules.ContinueAt,
            rules.Spaces.FirstLevel,
            rules.Spaces.SecondLevel,
            rules.Spaces.ThirdLevel,
            .. rules.QuotationTypes.Expected,
            .. rules.QuotationTypes.Unexpected,
        ];
        if (text.Any(value => value != null && !CanBeStored(value)))
            throw new InvalidDataException(
                "The Quotation rules must not hold a control character, or a character Paratext can't store."
            );
        return rules;
    }

    /// <summary>
    /// Writes the rules through Paratext's typed project settings, which store an empty first
    /// level as "none" (unless <see cref="FirstLevelStored"/> is false) and keep the settings that say whether quotes continue in step with the
    /// continuing marks. Under <see cref="QuotationTypesSettingsOption.Recommended"/>, no lists of
    /// quotation types are stored, and any stored earlier are removed, as Paratext 9 does.
    /// </summary>
    public void WriteTo(ProjectSettings settings)
    {
        bool isCustom = QuotationTypes.Option == QuotationTypesSettingsOption.Custom;

        // An empty first level is stored as "none" only where the rules say it is stored, so that
        // saving the rules of a project never set up doesn't make it one that uses no quotation marks
        if (!FirstLevelStored && Levels[0].Open == "" && Levels[0].Close == "")
            // Unlike RemoveSetting, this tells ParatextData the setting changed, so the quotation
            // information it caches for the Quotations check is rebuilt
            settings.SetSetting(Setting.Quotes, null);
        else
            settings.Quotes = new QuoteMarks(Levels[0].Open, Levels[0].Close);
        settings.InnerQuotes = new QuoteMarks(Levels[1].Open, Levels[1].Close);
        settings.InnerInnerQuotes = new QuoteMarks(Levels[2].Open, Levels[2].Close);
        settings.Continuer = new ContinuerMarks(Levels[0].Continuer);
        settings.InnerContinuer = new ContinuerMarks(Levels[1].Continuer);
        settings.InnerInnerContinuer = new ContinuerMarks(Levels[2].Continuer);
        settings.ContinueAt = ContinueAt;
        settings.QuoteClosesAllQuoteLevels = ClosesAllLevels;
        settings.VerboseQuotes = ListAllMarksNearErrors;
        // TODO: ParatextData rebuilds the quotation information it caches for the Quotations
        // check when the marks, continuing marks or options change, but not when only the spaces
        // do, so after such a save the check keeps the old spaces until something else changes
        settings.QuoteFirstLevelSpace = Spaces.FirstLevel;
        settings.QuoteSecondLevelSpace = Spaces.SecondLevel;
        settings.QuoteThirdLevelSpace = Spaces.ThirdLevel;
        settings.QuotationTypesOption = QuotationTypes.Option;
        settings.ExpectedQuoteTypes = isCustom
            ? string.Join(TypeSeparator, QuotationTypes.Expected)
            : null;
        settings.UnexpectedQuoteTypes = isCustom
            ? string.Join(TypeSeparator, QuotationTypes.Unexpected)
            : null;
        settings.QuoteTypesCheckEnabled = QuotationTypes.CheckEnabled;
        settings.ApplyQuoteRulesInFootnoteCitations = ApplyInFootnoteCitations;
    }

    /// <summary>
    /// Whether Settings.xml can hold the value and Paratext read it back as given: no control
    /// characters, which Paratext can read back as nothing (a line break among them), and no
    /// characters XML can't hold
    /// </summary>
    private static bool CanBeStored(string value)
    {
        if (value.Any(char.IsControl))
            return false;
        try
        {
            XmlConvert.VerifyXmlChars(value);
            return true;
        }
        catch (XmlException)
        {
            return false;
        }
    }

    private static QuotationLevel ReadLevel(QuoteMarks quotes, ContinuerMarks continuer) =>
        new()
        {
            Open = quotes.BeginWithAlt,
            Continuer = continuer.ToString(),
            Close = quotes.EndWithAlt,
        };

    /// <summary>Paratext stores quotation types as one comma-separated list of their names</summary>
    private static string[] ReadTypes(string types) =>
        types.Split(TypeSeparator, StringSplitOptions.RemoveEmptyEntries);
}

/// <summary>The quote marks of one level</summary>
public sealed record QuotationLevel
{
    /// <summary>The opening mark</summary>
    public required string Open { get; init; }

    /// <summary>The continuing mark</summary>
    public required string Continuer { get; init; }

    /// <summary>The closing mark</summary>
    public required string Close { get; init; }
}

/// <summary>
/// The spaces used with the quote marks. Each level holds a space's code, such as <c>U+00A0</c>,
/// <c>ANY</c> for spaces optional, or <c>""</c> for no space allowed, and is <c>null</c> where the
/// project stores nothing for it.
/// </summary>
public sealed record QuotationSpaces
{
    /// <summary>The space used with the first level's marks</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? FirstLevel { get; init; }

    /// <summary>The space used with the second level's marks</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? SecondLevel { get; init; }

    /// <summary>The space used with the third level's marks</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? ThirdLevel { get; init; }
}

/// <summary>The settings of the Quotation types check</summary>
public sealed record QuotationTypeSettings
{
    /// <summary>Whether Paratext works out the types or the project lists them</summary>
    public required QuotationTypesSettingsOption Option { get; init; }

    /// <summary>Whether the Quotation types check is enabled</summary>
    public required bool CheckEnabled { get; init; }

    /// <summary>The quotation types expected to be marked</summary>
    public required IReadOnlyList<string> Expected { get; init; }

    /// <summary>The quotation types expected not to be marked</summary>
    public required IReadOnlyList<string> Unexpected { get; init; }
}
