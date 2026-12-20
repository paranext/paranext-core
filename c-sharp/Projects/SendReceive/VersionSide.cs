namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// One side of a <c>getVerseChanges</c> comparison: a version of the project, the version it was
/// made from, or a text the caller gives, such as what a restore would make. Matches TS
/// <c>VersionSide</c>.
/// </summary>
/// <param name="RevisionId">Hex id of the version, as <c>getRevisions</c> reports it.</param>
/// <param name="Parent">Take the version's first parent instead. A version with none has no
/// books.</param>
/// <param name="Usfm">The book's USFM, or some of its verses, instead of a version.</param>
public record VersionSide(string? RevisionId = null, bool Parent = false, string? Usfm = null);
