namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// The result of the <c>replaceBookText</c> command. Matches TS <c>ReplaceBookTextResult</c>.
/// </summary>
/// <param name="Status">How the request ended.</param>
/// <param name="BookNums">Numbers of the books <paramref name="Status"/> is about. Empty when it is
/// about the whole project.</param>
public record ReplaceBookTextResult(ReplaceBookTextStatus Status, int[] BookNums)
{
    /// <summary>
    /// Messages reported while the books were saved and replaced. Not localized, usually English.
    /// </summary>
    public string[] Warnings { get; init; } = [];
}
