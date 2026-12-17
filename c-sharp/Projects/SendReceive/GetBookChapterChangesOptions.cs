namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// Options for the <c>getBookChapterChanges</c> command. Matches TS
/// <c>GetBookChapterChangesOptions</c>.
/// </summary>
/// <param name="Chapter">Count only the versions that changed this chapter towards
/// <paramref name="Limit"/>. Versions that changed others are in the answer all the same.</param>
/// <param name="Limit">How many versions to look for. The answer can have fewer, and still have a
/// next page.</param>
/// <param name="Before">Where to go on: <see cref="BookChapterChanges.Next"/> of the answer
/// before.</param>
public record GetBookChapterChangesOptions(
    int? Chapter = null,
    int Limit = GetBookChapterChangesOptions.DefaultLimit,
    string? Before = null
)
{
    public const int DefaultLimit = 20;
}
