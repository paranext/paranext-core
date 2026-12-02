using System.Text.Json.Serialization;

namespace Paranext.DataProvider.Projects;

/// <summary>
/// Selects which of a project's interlinear files one read takes on, keeping it inside
/// <see cref="Pt9InterlinearReader.MaxPt9InterlinearDataBytes"/>. <c>Paths</c> holds manifest keys;
/// null or absent reads every interlinear file the project has, and empty is refused. A path the
/// project does not have fails the whole read, so a caller never mistakes a missing file for a book
/// that holds no data. <c>Setups</c> and <c>HasAssociatedLexicalProject</c> come from project
/// settings, so every read carries them whatever the selection.
///
/// <c>Paths</c> is built from a freshly polled manifest each time rather than replayed from a
/// stored list: a key names where a file currently lives, not the book itself.
///
/// A member this record does not declare fails deserialization rather than being skipped. Without
/// that, a mis-cased or misspelled key binds <c>Paths</c> to null, which reads the whole project:
/// a caller reading file by file would assemble one copy per read and never be told.
/// </summary>
[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record Pt9InterlinearDataSelector(
    [property: JsonPropertyName("paths")] List<string>? Paths = null
);
