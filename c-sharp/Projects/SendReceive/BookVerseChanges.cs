namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>The answer of <c>getVerseChanges</c>. Matches TS <c>BookVerseChanges</c>.</summary>
/// <param name="Book">What happened to the whole book.</param>
/// <param name="Verses">The verses that changed, or all of them when asked, in the later side's
/// order; a verse only the earlier side has comes after the one it followed there.</param>
public record BookVerseChanges(BookChangeKind Book, VerseChange[] Verses);
