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
    /// <summary>A side of the number where no space is required</summary>
    public const string SpaceNotAllowed = "notAllowed";

    /// <summary>A side of the number where any space is required</summary>
    public const string AnySpace = "any";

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

    /// <summary>Reads the project's Number settings</summary>
    public static NumberSettings FromScrText(ScrText scrText)
    {
        ProjectSettings settings = scrText.Settings;
        NumberSpacingType spacing = settings.NumberSpacing;
        return new NumberSettings
        {
            DecimalPoint = settings.NumberDecimalPoint.ToString(),
            ThousandsSeparator = settings.NumberThousandsSeparator,
            Grouping = settings.HindiUrduNumberGrouping ? "indian" : "western",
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
            OrdinalType = settings.NumberOrdinalType.ToString(),
            Ordinals = settings.NumberOrdinals,
            HaveBeenReviewed = settings.NumberSettingsHaveBeenReviewed,
        };
    }

    /// <summary>The Number settings a caller sent, as the JSON of the setting's value</summary>
    public static NumberSettings Parse(object? value) =>
        value?.ToString()?.DeserializeFromJson<NumberSettings>()
        ?? throw new InvalidDataException("Number settings must not be null");

    /// <summary>
    /// Writes every field through Paratext's typed project settings, in memory: the caller saves.
    /// </summary>
    public void WriteTo(ProjectSettings settings)
    {
        bool isSpaceRequiredBefore = SpaceBefore != SpaceNotAllowed;
        bool isSpaceRequiredAfter = SpaceAfter != SpaceNotAllowed;

        settings.NumberDecimalPoint = DecimalPoint[0];
        settings.NumberThousandsSeparator = ThousandsSeparator;
        settings.HindiUrduNumberGrouping = Grouping == "indian";
        settings.NumberInitialPunctuation = StoredOrDefaulted(InitialPunctuation);
        settings.NumberMedialPunctuation = StoredOrDefaulted(MedialPunctuation);
        settings.NumberFinalPunctuation = StoredOrDefaulted(FinalPunctuation);
        settings.NumberSpacing = (isSpaceRequiredBefore, isSpaceRequiredAfter) switch
        {
            (true, true) => NumberSpacingType.bothRequired,
            (false, true) => NumberSpacingType.notBefore,
            (true, false) => NumberSpacingType.notAfter,
            (false, false) => NumberSpacingType.notRequired,
        };
        settings.NumberSpaceBeforeChar = SpaceCharacter(SpaceBefore);
        settings.NumberSpaceAfterChar = SpaceCharacter(SpaceAfter);
        settings.NumberOrdinalType = Enum.Parse<NumberOrdinalType>(OrdinalType);
        settings.NumberOrdinals = StoredOrDefaulted(Ordinals);
        settings.NumberSettingsHaveBeenReviewed = HaveBeenReviewed;
    }

    /// <summary>
    /// A field Paratext defaults only until the settings are reviewed is left unstored when empty.
    /// Paratext then reads it as empty once the settings are reviewed and as its default before. A
    /// stored empty value would read as empty either way.
    /// </summary>
    private static string? StoredOrDefaulted(string value) => value == "" ? null : value;

    /// <summary>The space character required on a side, or null where none is chosen</summary>
    private static string? SpaceCharacter(string space) =>
        space is SpaceNotAllowed or AnySpace ? null : space;

    private static string WithoutSpaces(string marks) => marks.Replace(" ", "");

    private static string ReadSpace(bool isRequired, string spaceCharacter)
    {
        if (!isRequired)
            return SpaceNotAllowed;
        return string.IsNullOrEmpty(spaceCharacter) ? AnySpace : spaceCharacter;
    }
}
