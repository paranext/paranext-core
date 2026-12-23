namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// What the <c>replaceBookText</c> command does to one book. Matches TS <c>BookTextReplacement</c>.
/// </summary>
/// <param name="BookNum">Number of the book.</param>
/// <param name="ExpectedUsfm">The whole book as <c>getBookUSFM</c> returned it. Nothing is replaced
/// unless it still is exactly this, line ends aside. Nullable only so that a missing value reaches
/// the command, which refuses it with <c>INVALID_ARGUMENT</c>; TypeScript requires it (empty for a
/// book whose file is empty).</param>
/// <param name="NewUsfm">The whole book as it is to be. Required unless <paramref name="Remove"/> is
/// set.</param>
/// <param name="Remove">Take the book out of the project instead.</param>
public record BookTextReplacement(
    int BookNum,
    string? ExpectedUsfm,
    string? NewUsfm = null,
    bool Remove = false
);
