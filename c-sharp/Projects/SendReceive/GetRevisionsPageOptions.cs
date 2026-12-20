namespace Paranext.DataProvider.Projects.SendReceive;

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
