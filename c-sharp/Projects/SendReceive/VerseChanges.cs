namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// One side of a <c>getVerseChanges</c> comparison: a version of the project, the version it was
/// made from, or a text the caller gives, such as what a restore would make. Matches TS
/// <c>VersionSide</c>.
/// </summary>
/// <param name="RevisionId">Hex id of the version, as <c>getRevisions</c> reports it.</param>
/// <param name="Parent">Take the version's first parent instead. A version with none has no
/// books.</param>
/// <param name="Usfm">The book's USFM, or some of its verses, instead of a version.</param>
public record VersionSide(string? RevisionId = null, bool Parent = false, string? Usfm = null)
{
    /// <summary>A version, or a text, but not both, and <c>parent</c> only with a version.</summary>
    public bool IsValid() => (RevisionId == null) != (Usfm == null) && !(Parent && Usfm != null);
}

/// <summary>
/// Options for the <c>getVerseChanges</c> command. Matches TS <c>GetVerseChangesOptions</c>.
/// </summary>
/// <param name="From">The earlier side; null for the project's files now.</param>
/// <param name="To">The later side; null for the project's files now.</param>
/// <param name="Chapter">Only the verses of this chapter.</param>
/// <param name="IncludeUnchanged">Also list the verses that are the same on both sides.</param>
public record GetVerseChangesOptions(
    VersionSide? From,
    VersionSide? To,
    int? Chapter = null,
    bool IncludeUnchanged = false
);

/// <summary>What happened to the whole book between the two sides.</summary>
public enum BookChangeKind
{
    /// <summary>On both sides, with the same verses.</summary>
    Unchanged,

    /// <summary>On both sides, with some verses changed.</summary>
    Changed,

    /// <summary>Only on the later side.</summary>
    Added,

    /// <summary>Only on the earlier side.</summary>
    Removed,

    /// <summary>On neither side.</summary>
    Absent,
}

/// <summary>What happened to one verse between the two sides.</summary>
public enum VerseChangeKind
{
    Unchanged,
    Changed,
    Added,
    Removed,
}

/// <summary>Whether a token is on both sides, or only on one.</summary>
public enum VerseDiffOp
{
    Unchanged,
    Added,
    Removed,
}

/// <summary>
/// One token of ParatextData's <c>DiffToken.DiffUsfm</c>: a run of words, or a marker.
/// Matches TS <c>VerseDiffToken</c>.
/// </summary>
/// <param name="Op">Whether it is on both sides, only the later one or only the earlier one.</param>
/// <param name="Type">The USFM token type in camel case: <c>text</c>, <c>verse</c>,
/// <c>paragraph</c>, <c>character</c>, <c>note</c>, <c>end</c>, <c>milestone</c> and so on.</param>
/// <param name="Marker">The marker without its backslash (<c>f</c>, <c>p</c>, <c>wj</c>), or null for
/// text.</param>
/// <param name="Text">The words of a <c>text</c> token; for others what ParatextData keeps there, such
/// as a note's caller.</param>
/// <param name="Usfm">The token as USFM.</param>
public record VerseDiffToken(
    VerseDiffOp Op,
    string Type,
    string? Marker,
    string? Text,
    string Usfm
);

/// <summary>One verse of a <c>getVerseChanges</c> answer. Matches TS <c>VerseChange</c>.</summary>
/// <param name="Chapter">Its chapter. What comes before chapter 1 is in chapter 1.</param>
/// <param name="Verse">Its number as written, such as <c>4</c> or <c>4-5</c>; <c>0</c> for what comes
/// before the first verse of a chapter.</param>
/// <param name="Kind">What happened to it.</param>
/// <param name="Before">Its USFM on the earlier side; null when it is not there.</param>
/// <param name="After">Its USFM on the later side; null when it is not there.</param>
/// <param name="Tokens">Its words and markers, each marked unchanged, added or removed, in reading
/// order.</param>
public record VerseChange(
    int Chapter,
    string Verse,
    VerseChangeKind Kind,
    string? Before,
    string? After,
    VerseDiffToken[] Tokens
);

/// <summary>The answer of <c>getVerseChanges</c>. Matches TS <c>BookVerseChanges</c>.</summary>
/// <param name="Book">What happened to the whole book.</param>
/// <param name="Verses">The verses that changed, or all of them when asked, in the later side's
/// order; a verse only the earlier side has comes after the one it followed there.</param>
public record BookVerseChanges(BookChangeKind Book, VerseChange[] Verses);
