namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// Options for the <c>getBookUsfmAtRevision</c> command. Matches TS
/// <c>GetBookUsfmAtRevisionOptions</c>.
/// </summary>
/// <param name="Parent">Read the book at the revision's first parent instead of at the revision
/// itself.</param>
public record GetBookUsfmAtRevisionOptions(bool Parent = false);
