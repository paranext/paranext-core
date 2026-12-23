namespace Paranext.DataProvider.Projects.SendReceive;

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
