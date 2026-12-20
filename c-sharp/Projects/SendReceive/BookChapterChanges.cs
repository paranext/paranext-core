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
