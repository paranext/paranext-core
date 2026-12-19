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
        language.CharacterStr = string.Join(
            "\n",
            entries.Select(entry => string.Join(ScrLanguage.defaultSeparator, entry))
        );
        language.Save(scrText);
    }
}
