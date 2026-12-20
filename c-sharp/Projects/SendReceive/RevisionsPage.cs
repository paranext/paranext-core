namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// Filters for the <c>getRevisionsPage</c> command. Every filter given must match. Matches TS
/// <c>RevisionsFilter</c>.
/// </summary>
/// <param name="Users">Only versions made by one of these people.</param>
/// <param name="BookNums">Only versions that changed, added or deleted one of these books.</param>
/// <param name="FromTimestamp">Only versions made at or after this instant (ISO 8601).</param>
/// <param name="ToTimestamp">Only versions made before this instant (ISO 8601).</param>
/// <param name="Text">Only versions whose comment contains this text, ignoring case.</param>
public record RevisionsFilter(
    string[]? Users = null,
    int[]? BookNums = null,
    string? FromTimestamp = null,
    string? ToTimestamp = null,
    string? Text = null
);

/// <summary>
/// Options for the <c>getRevisionsPage</c> command. Matches TS <c>GetRevisionsPageOptions</c>.
/// </summary>
/// <param name="Filter">Filters; none means every listed version.</param>
/// <param name="Offset">First row to return, counted from the newest matching version.</param>
/// <param name="Limit">How many rows at most; at most <see cref="MaxLimit"/>.</param>
/// <param name="AroundRevisionId">Return the page that holds this version instead.</param>
public record GetRevisionsPageOptions(
    RevisionsFilter? Filter = null,
    int Offset = 0,
    int Limit = GetRevisionsPageOptions.DefaultLimit,
    string? AroundRevisionId = null
)
{
    public const int DefaultLimit = 100;
    public const int MaxLimit = 500;
}
