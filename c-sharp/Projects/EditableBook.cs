using System.Text.Json.Serialization;

namespace Paranext.DataProvider.Projects;

/// <summary>
/// A book the user may edit at least partly. This record must serialize to the EditableBook type
/// defined in TypeScript.
/// </summary>
/// <param name="BookNum">1-based book number</param>
/// <param name="Chapters">
/// Ascending numbers of the chapters the user may edit; omitted from the wire (null) for the whole
/// book, because TypeScript has no null.
/// </param>
public sealed record EditableBook(
    int BookNum,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int[]? Chapters = null
);
