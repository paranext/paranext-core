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
