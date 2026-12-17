using System.Text.Json.Serialization;

namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// A page of the versions that changed a book, newest first: the result of the
/// <c>getBookChapterChanges</c> command. Matches TS <c>BookChapterChanges</c>.
/// </summary>
/// <param name="Versions">The versions on this page</param>
/// <param name="Next">What to pass as <see cref="GetBookChapterChangesOptions.Before"/> to go on.
/// Null, and left out of the JSON, when there are no older versions.</param>
public record BookChapterChanges(
    IReadOnlyList<BookVersion> Versions,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Next = null
);

/// <summary>
/// A version that changed a book, or has a comment of its own. Matches TS <c>BookVersion</c>.
/// </summary>
/// <param name="Id">Hex id of the revision</param>
/// <param name="CommitTimeStamp">When it was saved</param>
/// <param name="UserName">Who saved it</param>
/// <param name="RevisionComment">Its comment. Null, and left out of the JSON, without one.</param>
/// <param name="Chapters">Numbers of the chapters it changed. Empty when it did not change the
/// book and is here for its comment.</param>
/// <param name="IsMerge">Whether it joined two lines of work. Its chapters are then those that
/// differ from both sides.</param>
/// <param name="IsUnreadable">Whether the book's text in it cannot be read, so that it is not
/// known which chapters it changed. The next version is compared with the last readable one.</param>
/// <param name="ListedAncestorIds">Ids of the nearest ancestors that this command lists for the book.
/// Following them reaches exactly this version's ancestors in that list.</param>
public record BookVersion(
    string Id,
    DateTimeOffset CommitTimeStamp,
    string UserName,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? RevisionComment,
    IReadOnlyList<int> Chapters,
    bool IsMerge,
    bool IsUnreadable,
    IReadOnlyList<string> ListedAncestorIds
);
