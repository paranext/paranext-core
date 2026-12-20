namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// Options for the <c>getVerseChanges</c> command. Matches TS <c>GetVerseChangesOptions</c>.
/// </summary>
/// <param name="From">The earlier side; null for the project's files now.</param>
/// <param name="To">The later side; null for the project's files now.</param>
/// <param name="Chapter">Only the verses of this chapter.</param>
/// <param name="IncludeUnchanged">Also list the verses that are the same on both sides.</param>
public record GetVerseChangesOptions(
    VersionSide? From = null,
    VersionSide? To = null,
    int? Chapter = null,
    bool IncludeUnchanged = false
);
