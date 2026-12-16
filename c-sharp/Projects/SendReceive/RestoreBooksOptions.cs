namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// Options for the <c>restoreBooks</c> command. Matches TS <c>RestoreBooksOptions</c>.
/// </summary>
/// <param name="BeforeRevision">Restore the books as they were at the revision's first parent, that
/// is, before the revision's changes.</param>
public record RestoreBooksOptions(bool BeforeRevision = false);
