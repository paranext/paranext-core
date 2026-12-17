namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// How a request to replace the text of books ended. Every status except <see cref="Replaced"/> and
/// <see cref="PartlyReplaced"/> means that no book was replaced. Text that was not in the history yet
/// may already have been saved as a version. Matches TS <c>ReplaceBookTextStatus</c>.
/// </summary>
/// <remarks>
/// Serializes in camelCase (<c>"replaced"</c>, <c>"partlyReplaced"</c>, …) through the
/// <c>JsonStringEnumConverter</c> that <c>SerializationOptions</c> registers for every enum, so
/// renaming a member changes the wire format.
/// </remarks>
public enum ReplaceBookTextStatus
{
    /// <summary>
    /// The books have the new text. Those that had other text before have it in a version too. Those
    /// that had it already were left alone, so it may not be in any version yet.
    /// </summary>
    Replaced,

    /// <summary>
    /// The command stopped partway and could not put everything back, or another program changed a book
    /// after it was replaced. The books in <see cref="ReplaceBookTextResult.BookNums"/> may hold other
    /// text than before, or a version since may have the new text. Do not rely on the earlier text, or on
    /// what another program wrote meanwhile, being in the version history: read the books again.
    /// </summary>
    PartlyReplaced,

    /// <summary>
    /// The text of the books in <see cref="ReplaceBookTextResult.BookNums"/> is not the expected text,
    /// or another program changed it just then.
    /// </summary>
    ChangedSince,

    /// <summary>
    /// The project does not have the books in <see cref="ReplaceBookTextResult.BookNums"/>. An empty
    /// book is not missing.
    /// </summary>
    BookMissing,

    /// <summary>
    /// The books in <see cref="ReplaceBookTextResult.BookNums"/> exist under another name than the
    /// project uses, so one could be taken for the other.
    /// </summary>
    BookUnderOtherName,

    /// <summary>
    /// The user is an observer, or may not make this change to the books in
    /// <see cref="ReplaceBookTextResult.BookNums"/>: a chapter that differs is not theirs to edit, or
    /// taking out the book, or a chapter of it, takes more rights than they have.
    /// </summary>
    PermissionDenied,

    /// <summary>
    /// The new text of the books in <see cref="ReplaceBookTextResult.BookNums"/> is not valid for the
    /// book, such as text that does not begin with the book's own <c>\id</c>.
    /// </summary>
    InvalidNewText,

    /// <summary>
    /// The books in <see cref="ReplaceBookTextResult.BookNums"/> are not valid text in the
    /// project now, so replacing their text could change more than was asked.
    /// </summary>
    UnreadableBook,

    /// <summary>
    /// The app could not save the books in <see cref="ReplaceBookTextResult.BookNums"/> in the version
    /// history, so their text would have been lost.
    /// </summary>
    NotSaved,

    /// <summary>
    /// The app cannot open this kind of project, such as Study Bible Additions, or cannot change its
    /// text exactly as given.
    /// </summary>
    UnsupportedProject,

    /// <summary>
    /// A sync, or another operation that excludes one, is running or has not finished. Try again
    /// later.
    /// </summary>
    Busy,

    /// <summary>Another part of the app holds the project and did not let go in time.</summary>
    ProjectLocked,

    /// <summary>Another program holds the project's version history.</summary>
    HistoryLocked,

    /// <summary>It took too long and was stopped.</summary>
    TimedOut,
}
