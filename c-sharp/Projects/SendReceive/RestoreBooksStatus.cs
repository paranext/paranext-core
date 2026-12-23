namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// How a request to restore books ended. Every status except <see cref="Restored"/> and
/// <see cref="PartiallyRestored"/> means that no book was restored. Text that was not in the history
/// yet may already have been saved as a version. Matches TS <c>RestoreBooksStatus</c>.
/// </summary>
/// <remarks>
/// Serializes in camelCase (<c>"restored"</c>, <c>"partiallyRestored"</c>, …) through the
/// <c>JsonStringEnumConverter</c> that <c>SerializationOptions</c> registers for every enum, so
/// renaming a member changes the wire format.
/// </remarks>
public enum RestoreBooksStatus
{
    /// <summary>The books were restored and the result was saved as a new version.</summary>
    Restored,

    /// <summary>
    /// The restore stopped partway and could not be undone. The books in
    /// <see cref="RestoreBooksResult.BookNums"/> may hold other text than before; their text from
    /// before may be in the version history.
    /// </summary>
    PartiallyRestored,

    /// <summary>
    /// The user is an observer, or may not edit the books in
    /// <see cref="RestoreBooksResult.BookNums"/>.
    /// </summary>
    PermissionDenied,

    /// <summary>
    /// The app cannot open this kind of project, such as Study Bible Additions, and so does not
    /// change its text.
    /// </summary>
    UnsupportedProject,

    /// <summary>
    /// A sync, or another operation that excludes one, is running or has not finished. Try again
    /// later.
    /// </summary>
    Busy,

    /// <summary>
    /// The books in <see cref="RestoreBooksResult.BookNums"/> did not exist in the target version.
    /// </summary>
    BookNotInRevision,

    /// <summary>
    /// The target version has the books in <see cref="RestoreBooksResult.BookNums"/> in a form that
    /// can be read but not restored.
    /// </summary>
    BookUnderOtherName,

    /// <summary>Another part of the app holds the project and did not let go in time.</summary>
    ProjectLocked,

    /// <summary>Another program holds the project's version history.</summary>
    HistoryLocked,

    /// <summary>Restoring took too long and was stopped.</summary>
    TimedOut,
}
