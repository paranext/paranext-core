using System.Text.Json;
using Paranext.DataProvider.JsonUtils;
using Paratext.Data;
using Paratext.Data.ProjectSettingsAccess;

namespace Paranext.DataProvider.Projects;

/// <summary>
/// The project's Number settings, which tell the Numbers check how the project writes numbers: the
/// value of the <c>platformScripture.numberSettings</c> project setting. Every field is read through
/// Paratext's typed project settings, so Paratext's defaults, and the rule that some of them apply
/// only until the settings are reviewed, come from ParatextData.
/// </summary>
public sealed record NumberSettings
{
    /// <summary>A side of the number where a space is not allowed</summary>
    public const string SpaceNotAllowed = "notAllowed";

    /// <summary>A side of the number where a space is required, of any kind</summary>
    public const string AnySpace = "any";

    /// <summary>
    /// Why a save is refused on a Study Bible Additions project: its Numbers check uses its base
    /// project's settings
    /// </summary>
    public const string StudyBibleAdditionsRefusal =
        "A Study Bible Additions project uses its base project's Number settings, so they can't be saved in it.";

    private const string Western = "western";
    private const string Indian = "indian";
    private const string Suffix = "suffix";
    private const string Prefix = "prefix";

    /// <summary>
    /// The spaces Paratext's Number settings window offers to require: em, en, simple, no-break,
    /// narrow no-break, thin, hair and ideographic
    /// </summary>
    private static readonly HashSet<string> s_namedSpaces =
    [
        "\u2003",
        "\u2002",
        " ",
        "\u00A0",
        "\u202F",
        "\u2009",
        "\u200A",
        "\u3000",
    ];

    /// <summary>The decimal point: one character</summary>
    public required string DecimalPoint { get; init; }

    /// <summary>The thousands separator: empty or one character</summary>
    public required string ThousandsSeparator { get; init; }

    /// <summary>"western" (123,456,789) or "indian" (12,34,56,789)</summary>
    public required string Grouping { get; init; }

    /// <summary>The marks that may come before a number, with no spaces</summary>
    public required string InitialPunctuation { get; init; }

    /// <summary>The marks that may come between the digits of a number, with no spaces</summary>
    public required string MedialPunctuation { get; init; }

    /// <summary>The marks that may come after a number, with no spaces</summary>
    public required string FinalPunctuation { get; init; }

    /// <summary>
    /// The space before a number: <see cref="SpaceNotAllowed"/>, <see cref="AnySpace"/>, or the one
    /// space character required
    /// </summary>
    public required string SpaceBefore { get; init; }

    /// <summary>The space after a number, as <see cref="SpaceBefore"/></summary>
    public required string SpaceAfter { get; init; }

    /// <summary>"suffix" or "prefix"</summary>
    public required string OrdinalType { get; init; }

    /// <summary>The ordinals, separated by spaces</summary>
    public required string Ordinals { get; init; }

    /// <summary>Whether the settings have been reviewed</summary>
    public required bool HaveBeenReviewed { get; init; }

    /// <summary>
    /// Reads the Number settings the project's Numbers check uses: for a Study Bible Additions
    /// project, its base project's, whatever the project stores itself
    /// </summary>
    public static NumberSettings FromScrText(ScrText scrText)
    {
        ProjectSettings settings = scrText.SettingsScrText.Settings;
        NumberSpacingType spacing = settings.NumberSpacing;
        return new NumberSettings
        {
            DecimalPoint = settings.NumberDecimalPoint.ToString(),
            ThousandsSeparator = settings.NumberThousandsSeparator,
            Grouping = settings.HindiUrduNumberGrouping ? Indian : Western,
            InitialPunctuation = WithoutSpaces(settings.NumberInitialPunctuation),
            MedialPunctuation = WithoutSpaces(settings.NumberMedialPunctuation),
            FinalPunctuation = WithoutSpaces(settings.NumberFinalPunctuation),
            SpaceBefore = ReadSpace(
                ProjectSettings.IsSpaceRequiredBeforeNumber(spacing),
                settings.NumberSpaceBeforeChar
            ),
            SpaceAfter = ReadSpace(
                ProjectSettings.IsSpaceRequiredAfterNumber(spacing),
                settings.NumberSpaceAfterChar
            ),
            OrdinalType = settings.NumberOrdinalType == NumberOrdinalType.prefix ? Prefix : Suffix,
            Ordinals = settings.NumberOrdinals,
            HaveBeenReviewed = settings.NumberSettingsHaveBeenReviewed,
        };
    }

    /// <summary>
    /// The Number settings a caller sent, as the JSON of the setting's value. Refuses the whole
    /// object if any field holds a value Paratext can't store, so a save never stops part way.
    /// </summary>
    public static NumberSettings Parse(object? value)
    {
        NumberSettings? numberSettings;
        try
        {
            numberSettings = value?.ToString()?.DeserializeFromJson<NumberSettings>();
        }
        catch (JsonException ex)
        {
            throw new InvalidDataException($"Number settings could not be read: {ex.Message}", ex);
        }
        if (numberSettings == null)
            throw new InvalidDataException("Number settings must not be null");

        if (numberSettings.DecimalPoint?.Length != 1)
            throw new InvalidDataException("The decimal point must be one character");
        if (numberSettings.ThousandsSeparator is not { Length: <= 1 })
            throw new InvalidDataException(
                "The thousands separator must be empty or one character"
            );
        if (numberSettings.Grouping is not (Western or Indian))
            throw new InvalidDataException($"Number grouping must be {Western} or {Indian}");
        if (
            numberSettings.InitialPunctuation == null
            || numberSettings.MedialPunctuation == null
            || numberSettings.FinalPunctuation == null
            || numberSettings.Ordinals == null
        )
            throw new InvalidDataException("Punctuation and ordinals must not be null");
        if (!IsSpace(numberSettings.SpaceBefore) || !IsSpace(numberSettings.SpaceAfter))
            throw new InvalidDataException(
                $"A space must be {SpaceNotAllowed}, {AnySpace} or one of the spaces Paratext offers"
            );
        if (numberSettings.OrdinalType is not (Suffix or Prefix))
            throw new InvalidDataException($"The ordinal type must be {Suffix} or {Prefix}");
        return numberSettings;
    }

    /// <summary>
    /// Writes every field through Paratext's typed project settings, in memory: the caller saves.
    /// </summary>
    /// <remarks>
    /// A field Paratext defaults only until the settings are reviewed (initial, medial and final
    /// punctuation, and ordinals) is left unstored when empty: Paratext reads it as empty once the
    /// settings are reviewed and as its default before, where a stored empty value would read as
    /// empty either way. A space character's key is stored only when a character is chosen.
    ///
    /// A project whose settings ParatextData delegates to its base project reads any Number setting
    /// it doesn't store from that base. A save makes the settings its own, so there every field is
    /// stored, an empty one as empty, and an emptied field reads as empty even before review. Of
    /// those projects only an auxiliary resource gets here: a save is refused on a Study Bible
    /// Additions project, whose Numbers check uses its base project's settings.
    /// </remarks>
    public void WriteTo(ProjectSettings settings)
    {
        string? noValue = settings.DelegatedText ? "" : null;
        bool isSpaceRequiredBefore = SpaceBefore != SpaceNotAllowed;
        bool isSpaceRequiredAfter = SpaceAfter != SpaceNotAllowed;

        settings.NumberDecimalPoint = DecimalPoint[0];
        settings.NumberThousandsSeparator = ThousandsSeparator;
        settings.HindiUrduNumberGrouping = Grouping == Indian;
        settings.NumberInitialPunctuation = EmptyAs(InitialPunctuation, noValue);
        settings.NumberMedialPunctuation = EmptyAs(MedialPunctuation, noValue);
        settings.NumberFinalPunctuation = EmptyAs(FinalPunctuation, noValue);
        settings.NumberSpacing = (isSpaceRequiredBefore, isSpaceRequiredAfter) switch
        {
            (true, true) => NumberSpacingType.bothRequired,
            (false, true) => NumberSpacingType.notBefore,
            (true, false) => NumberSpacingType.notAfter,
            (false, false) => NumberSpacingType.notRequired,
        };
        settings.NumberSpaceBeforeChar = SpaceCharacter(SpaceBefore) ?? noValue;
        settings.NumberSpaceAfterChar = SpaceCharacter(SpaceAfter) ?? noValue;
        settings.NumberOrdinalType =
            OrdinalType == Prefix ? NumberOrdinalType.prefix : NumberOrdinalType.suffix;
        settings.NumberOrdinals = EmptyAs(Ordinals, noValue);
        settings.NumberSettingsHaveBeenReviewed = HaveBeenReviewed;
    }

    private static string? EmptyAs(string value, string? noValue) => value == "" ? noValue : value;

    /// <summary>The space character required on a side, or null where none is chosen</summary>
    private static string? SpaceCharacter(string space) =>
        space is SpaceNotAllowed or AnySpace ? null : space;

    private static bool IsSpace(string? space) =>
        space is SpaceNotAllowed or AnySpace || (space != null && s_namedSpaces.Contains(space));

    private static string WithoutSpaces(string marks) => marks.Replace(" ", "");

    private static string ReadSpace(bool isRequired, string spaceCharacter)
    {
        if (!isRequired)
            return SpaceNotAllowed;
        return string.IsNullOrEmpty(spaceCharacter) ? AnySpace : spaceCharacter;
    }
}
