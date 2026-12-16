namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// The result of the <c>restoreBooks</c> command. Matches TS <c>RestoreBooksResult</c>.
/// </summary>
/// <param name="Status">How the request ended.</param>
/// <param name="BookNums">Numbers of the books <paramref name="Status"/> is about. Empty when it is
/// about the whole project.</param>
public record RestoreBooksResult(RestoreBooksStatus Status, int[] BookNums)
{
    /// <summary>
    /// Messages reported while the books were saved and restored. Not localized, usually English.
    /// </summary>
    public string[] Warnings { get; init; } = [];
}
