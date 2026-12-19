using System.Text.Json;
using Paranext.DataProvider.JsonUtils;
using Paranext.DataProvider.Services;
using Paratext.Data;
using Paratext.Data.Languages;

namespace Paranext.DataProvider.Projects;

/// <summary>
/// <c>platformScripture.letterPairs</c>: the letters of the project's alphabet, kept in the
/// character lines of its language settings (the project's LDML file), one array per entry.
/// </summary>
internal static class LetterPairs
{
    /// <summary>
    /// The entries of the language's character lines, split as Paratext's LanguageCharacters splits
    /// them, not read from the CharacterCategorizer, which keeps no pairs of multigraphs
    /// </summary>
    public static List<string[]> Read(ScrLanguage language) =>
        language
            .CharacterLines.SelectMany(line =>
                line.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            )
            .Select(entry => entry.Split(ScrLanguage.defaultSeparator))
            .ToList();

    /// <summary>The entries a caller sent, as the JSON of the setting's value</summary>
    public static List<string[]> Parse(object? value)
    {
        List<string[]>? entries;
        try
        {
            entries = value?.ToString()?.DeserializeFromJson<List<string[]>>();
        }
        catch (JsonException ex)
        {
            throw new InvalidDataException($"The letters could not be read: {ex.Message}", ex);
        }
        if (entries == null)
            throw new InvalidDataException("The letters must not be null");

        // Entries are separated by spaces and line breaks and split on the separator, so a letter
        // holding one would be saved as different entries from those sent
        foreach (string[]? entry in entries)
        {
            if (entry == null || entry.Length == 0)
                throw new InvalidDataException("Each entry must hold at least one letter");
            foreach (string? letter in entry)
            {
                if (
                    string.IsNullOrEmpty(letter)
                    || letter.Any(char.IsWhiteSpace)
                    || letter.Contains(ScrLanguage.defaultSeparator)
                )
                    throw new InvalidDataException(
                        $"A letter must not be empty or hold a space, a line break or "
                            + $"'{ScrLanguage.defaultSeparator}'"
                    );
            }
        }
        return entries;
    }

    /// <summary>
    /// The Characters inventory's approved lists. Paratext writes every letter of the alphabet
    /// into them the first time the inventory is used, so a letter taken out of the alphabet would
    /// stay approved through them.
    /// </summary>
    private static readonly string[] s_approvedCharacterLists =
    [
        ProjectSettingsNames.PT_VALID_CHARACTERS,
        ProjectSettingsNames.PT_VALID_CHARACTERS + "_NonText",
    ];

    private const string IcuRulesRefusal =
        "This project's language sets its sort order with ICU rules, so it has no alphabet "
        + "to change.";

    /// <summary>
    /// Saves <paramref name="entries"/> as the project's alphabet, in the language file, and takes
    /// every letter the alphabet no longer has out of the Characters inventory's approved lists,
    /// so it is undecided again. The caller holds the project's write scope and lock.
    /// </summary>
    /// <remarks>
    /// Settings.xml is written first, then the language file. If either write fails, the alphabet
    /// and the lists in memory are put back, and Settings.xml is written back if it was saved, so
    /// the two files don't disagree and no later save carries what wasn't saved.
    /// </remarks>
    public static void Save(ScrText scrText, IReadOnlyList<string[]> entries)
    {
        ScrLanguage language = scrText.Language;
        if (language.CharactersDefinedByIcuRules)
            throw new InvalidOperationException(IcuRulesRefusal);

        string characterStr = ToCharacterStr(entries, language.CharacterLines.ToList());
        // The library stores lines that read as ICU sort rules as ICU rules, as an empty alphabet
        // does, and those would leave the language with no letters to change
        if (ParatextStringCollator.IsValidIcuRules(characterStr))
            throw new InvalidOperationException(
                "These letters can't be saved: Paratext would read them as ICU sort rules, "
                    + "and the language would have no alphabet to change."
            );

        var lettersTakenOut = Read(language)
            .SelectMany(entry => entry)
            .Except(entries.SelectMany(entry => entry))
            .ToHashSet();
        string characterStrBefore = language.CharacterStr;
        var listsBefore = new Dictionary<string, string>();
        foreach (string listName in s_approvedCharacterLists)
        {
            if (scrText.Settings.ParametersDictionary.TryGetValue(listName, out string? list))
                listsBefore[listName] = list;
        }

        bool settingsSaved = false;
        try
        {
            if (lettersTakenOut.Count > 0)
            {
                foreach (var (listName, list) in listsBefore)
                {
                    // Items are separated by single spaces; a leading space is the space itself
                    // SR-write-gate: exempt — reached only through SetProjectSetting, which enters the gate
                    scrText.Settings.SetSetting(
                        listName,
                        string.Join(
                            ' ',
                            list.Split(' ').Where(item => !lettersTakenOut.Contains(item))
                        )
                    );
                }
                // The caller notifies when it releases its lock
                // SR-write-gate: exempt — reached only through SetProjectSetting, which enters the gate
                scrText.Settings.Save(false);
                settingsSaved = true;
            }

            language.CharacterStr = characterStr;
            // SR-write-gate: exempt — reached only through SetProjectSetting, which enters the gate
            language.Save(scrText);
        }
        catch
        {
            // An empty alphabet can't be set back: the library would read it as ICU rules. The
            // language file still holds it, since that write is the last one.
            if (characterStrBefore.Length == 0)
                language.Reload(scrText);
            else
                language.CharacterStr = characterStrBefore;
            foreach (var (listName, list) in listsBefore)
                // SR-write-gate: exempt — reached only through SetProjectSetting, which enters the gate
                scrText.Settings.SetSetting(listName, list);
            if (settingsSaved)
            {
                try
                {
                    // SR-write-gate: exempt — reached only through SetProjectSetting, which enters the gate
                    scrText.Settings.Save(false);
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine(
                        $"Could not put back the approved characters after a failed alphabet save: {ex}"
                    );
                }
            }
            throw;
        }
    }

    /// <summary>
    /// The character lines for <paramref name="entries"/>. Entries on one line sort as one letter
    /// in the language's simple sort rules, so an entry stays on the line of the entry before it
    /// when the two shared a line before; any other entry, a new one included, starts a line.
    /// </summary>
    private static string ToCharacterStr(IReadOnlyList<string[]> entries, List<string> oldLines)
    {
        var oldLineOfEntry = new Dictionary<string, int>();
        for (int lineIndex = 0; lineIndex < oldLines.Count; lineIndex++)
        {
            foreach (
                string entry in oldLines[lineIndex]
                    .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            )
                oldLineOfEntry.TryAdd(entry, lineIndex);
        }

        var lines = new List<List<string>>();
        int? previousOldLine = null;
        foreach (
            string entry in entries.Select(parts =>
                string.Join(ScrLanguage.defaultSeparator, parts)
            )
        )
        {
            int? oldLine = oldLineOfEntry.TryGetValue(entry, out int index) ? index : null;
            if (oldLine != null && oldLine == previousOldLine)
                lines[^1].Add(entry);
            else
                lines.Add([entry]);
            previousOldLine = oldLine;
        }
        return string.Join("\n", lines.Select(line => string.Join(' ', line)));
    }
}
