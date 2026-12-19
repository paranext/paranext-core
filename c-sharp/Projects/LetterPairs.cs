using System.Text.Json;
using Paranext.DataProvider.JsonUtils;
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
            .CharacterLines.SelectMany(line => line.Split(' ', StringSplitOptions.RemoveEmptyEntries))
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
        return entries ?? throw new InvalidDataException("The letters must not be null");
    }

    /// <summary>
    /// Saves <paramref name="entries"/> as the project's alphabet, in the language file. The caller
    /// holds the project's write scope and lock.
    /// </summary>
    public static void Save(ScrText scrText, IReadOnlyList<string[]> entries)
    {
        ScrLanguage language = scrText.Language;
        language.CharacterStr = ToCharacterStr(entries, language.CharacterLines.ToList());
        language.Save(scrText);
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
            foreach (string entry in oldLines[lineIndex].Split(' ', StringSplitOptions.RemoveEmptyEntries))
                oldLineOfEntry.TryAdd(entry, lineIndex);
        }

        var lines = new List<List<string>>();
        int? previousOldLine = null;
        foreach (string entry in entries.Select(parts => string.Join(ScrLanguage.defaultSeparator, parts)))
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
