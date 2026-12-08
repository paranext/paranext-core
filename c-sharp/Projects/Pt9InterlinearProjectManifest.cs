using System.Text.Json.Serialization;

namespace Paranext.DataProvider.Projects;

/// <summary>
/// The project's interlinear files, and the ceiling a read of them is measured against.
///
/// <c>MaxReadBytes</c> is <see cref="Pt9InterlinearReader.MaxPt9InterlinearDataBytes"/>, in the
/// same units as <see cref="Pt9InterlinearFileInfo.SizeBytes"/>.
///
/// <c>Files</c> is keyed by project-relative path - the strings a data read's selector names - and
/// is empty when the project has no interlinear data.
/// </summary>
public sealed record Pt9InterlinearProjectManifest(
    [property: JsonPropertyName("maxReadBytes")] long MaxReadBytes,
    [property: JsonPropertyName("files")] Dictionary<string, Pt9InterlinearFileInfo> Files
);
