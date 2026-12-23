namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// Options for the <c>getBooksChangedSince</c> command. Matches TS
/// <c>GetBooksChangedSinceOptions</c>.
/// </summary>
/// <param name="Parent">Compare with the revision's first parent instead of with the revision
/// itself.</param>
public record GetBooksChangedSinceOptions(bool Parent = false);
