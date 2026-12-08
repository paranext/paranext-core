using System.Text.Json.Serialization;

namespace Paranext.DataProvider.Projects;

/// <summary>
/// One interlinear file as the manifest describes it, keyed there by project-relative path.
/// <c>Hash</c> is the change-detection token. <c>SizeBytes</c> is the size on disk, which a caller
/// sums against <see cref="Pt9InterlinearReader.MaxPt9InterlinearDataBytes"/> to group its reads
/// and to spot files no selection can retrieve. <c>GlossLanguage</c> and <c>BookId</c> come from a
/// book file's root element; both are null for the lexicon and the stored word analyses, which
/// carry no book identity, and for a file whose root element cannot be read, which the probe
/// reports rather than failing.
/// </summary>
public sealed record Pt9InterlinearFileInfo(
    [property: JsonPropertyName("hash")] string Hash,
    [property: JsonPropertyName("sizeBytes")] long SizeBytes,
    [property: JsonPropertyName("glossLanguage")] string? GlossLanguage,
    [property: JsonPropertyName("bookId")] string? BookId
);
