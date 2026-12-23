namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// Options for the <c>replaceBookText</c> command. Matches TS <c>ReplaceBookTextOptions</c>.
/// </summary>
/// <param name="Comment">The comment of the version that has the new text. Without one, the version
/// has no comment.</param>
public record ReplaceBookTextOptions(string? Comment = null);
