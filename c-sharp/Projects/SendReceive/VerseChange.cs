namespace Paranext.DataProvider.Projects.SendReceive;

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
