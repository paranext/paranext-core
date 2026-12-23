namespace Paranext.DataProvider.Projects;

/// <summary>
/// The payload of <see cref="ProjectLanguageChanges.EventType"/>. Must serialize to the
/// <c>ProjectLanguageChanged</c> type in <c>platform-scripture.d.ts</c>.
/// </summary>
internal sealed record ProjectLanguageChanged(string ProjectId);
