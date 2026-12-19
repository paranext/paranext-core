using System.Text.Json;
using System.Xml;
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
    /// <summary>
    /// Why a save is refused on a Study Bible Additions project: its Numbers check uses its base
    /// project's settings
    /// </summary>
    public const string StudyBibleAdditionsRefusal =
        "A Study Bible Additions project uses its base project's Number settings, so they can't be saved in it.";

    private const string SpaceNotAllowed = "notAllowed";
    private const string AnySpace = "any";
    private const string Western = "western";
    private const string Indian = "indian";
    private const string Suffix = "suffix";
    private const string Prefix = "prefix";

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
    /// The space before a number: "notAllowed", "any", or the one space character required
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
            throw new InvalidDataException("decimalPoint must be one character");
        if (numberSettings.ThousandsSeparator is not { Length: <= 1 })
            throw new InvalidDataException("thousandsSeparator must be empty or one character");
        if (numberSettings.Grouping is not (Western or Indian))
            throw new InvalidDataException($"grouping must be {Western} or {Indian}");
        RefuseNull(numberSettings.InitialPunctuation, "initialPunctuation");
        RefuseNull(numberSettings.MedialPunctuation, "medialPunctuation");
        RefuseNull(numberSettings.FinalPunctuation, "finalPunctuation");
        RefuseNull(numberSettings.Ordinals, "ordinals");
        if (!IsValidSpaceRule(numberSettings.SpaceBefore))
            throw new InvalidDataException(
                $"spaceBefore must be {SpaceNotAllowed}, {AnySpace} or one space character"
            );
        if (!IsValidSpaceRule(numberSettings.SpaceAfter))
            throw new InvalidDataException(
                $"spaceAfter must be {SpaceNotAllowed}, {AnySpace} or one space character"
            );
        if (numberSettings.OrdinalType is not (Suffix or Prefix))
            throw new InvalidDataException($"ordinalType must be {Suffix} or {Prefix}");
        RefuseUnstorableCharacters(numberSettings.DecimalPoint, "decimalPoint");
        RefuseUnstorableCharacters(numberSettings.ThousandsSeparator, "thousandsSeparator");
        RefuseUnstorableCharacters(numberSettings.InitialPunctuation, "initialPunctuation");
        RefuseUnstorableCharacters(numberSettings.MedialPunctuation, "medialPunctuation");
        RefuseUnstorableCharacters(numberSettings.FinalPunctuation, "finalPunctuation");
        RefuseUnstorableCharacters(numberSettings.Ordinals, "ordinals");
        return numberSettings;
    }

    /// <summary>
    /// Writes every field through Paratext's typed project settings, in memory: the caller saves.
    /// </summary>
    /// <remarks>
    /// Spaces are taken out of the initial, medial and final punctuation, as Paratext 9's Number
    /// settings window does.
    ///
    /// A field Paratext defaults only until the settings are reviewed (initial, medial and final
    /// punctuation, and ordinals) is stored as empty when emptied and reviewed, as Paratext 9's
    /// window stores it. Before review it is left unstored, so that Paratext reads it as its
    /// default: a stored empty value would read as empty either way. A space character's key is
    /// stored only when a character is chosen.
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
        string? noMarks = settings.DelegatedText || HaveBeenReviewed ? "" : null;
        bool isSpaceRequiredBefore = SpaceBefore != SpaceNotAllowed;
        bool isSpaceRequiredAfter = SpaceAfter != SpaceNotAllowed;

        settings.NumberDecimalPoint = DecimalPoint[0];
        settings.NumberThousandsSeparator = ThousandsSeparator;
        settings.HindiUrduNumberGrouping = Grouping == Indian;
        settings.NumberInitialPunctuation = EmptyAs(WithoutSpaces(InitialPunctuation), noMarks);
        settings.NumberMedialPunctuation = EmptyAs(WithoutSpaces(MedialPunctuation), noMarks);
        settings.NumberFinalPunctuation = EmptyAs(WithoutSpaces(FinalPunctuation), noMarks);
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
        settings.NumberOrdinals = EmptyAs(Ordinals, noMarks);
        settings.NumberSettingsHaveBeenReviewed = HaveBeenReviewed;
    }

    private static string? EmptyAs(string value, string? noValue) => value == "" ? noValue : value;

    /// <summary>The space character required on a side, or null where none is chosen</summary>
    private static string? SpaceCharacter(string space) =>
        space is SpaceNotAllowed or AnySpace ? null : space;

    /// <summary>
    /// Whether a side's space rule can be stored: not allowed, any space, or one space character.
    /// The window offers eight spaces, but a project may store another, and a save of what was read
    /// keeps it.
    /// </summary>
    private static bool IsValidSpaceRule(string? space) =>
        space is SpaceNotAllowed or AnySpace
        || (space is { Length: 1 } && char.IsWhiteSpace(space[0]) && !char.IsControl(space[0]));

    private static void RefuseNull(string? value, string field)
    {
        if (value == null)
            throw new InvalidDataException($"{field} must not be null");
    }

    /// <summary>
    /// Refuses a control character, which Paratext can read back as nothing (a line break among
    /// them), and any character Settings.xml can't hold
    /// </summary>
    private static void RefuseUnstorableCharacters(string value, string field)
    {
        if (value.Any(char.IsControl))
            throw new InvalidDataException($"{field} must not hold a control character");
        try
        {
            XmlConvert.VerifyXmlChars(value);
        }
        catch (XmlException)
        {
            throw new InvalidDataException($"{field} holds a character Paratext can't store");
        }
    }

    private static string WithoutSpaces(string marks) => marks.Replace(" ", "");

    private static string ReadSpace(bool isRequired, string spaceCharacter)
    {
        if (!isRequired)
            return SpaceNotAllowed;
        return string.IsNullOrEmpty(spaceCharacter) ? AnySpace : spaceCharacter;
    }
}
