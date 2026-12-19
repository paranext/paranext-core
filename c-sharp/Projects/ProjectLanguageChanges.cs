using Paranext.DataProvider.NetworkObjects.Documentation;

namespace Paranext.DataProvider.Projects;

/// <summary>
/// The payload of <see cref="ProjectLanguageChanges.EventType"/>. Must serialize to the
/// <c>ProjectLanguageChanged</c> type in <c>platform-scripture.d.ts</c>.
/// </summary>
internal sealed record ProjectLanguageChanged(string ProjectId);

/// <summary>
/// Tells the checks and extensions that this backend saved a project's language settings (its
/// LDML file), which change its letters and so what the checks do. Settings.xml changes are
/// noticed from the file watcher instead; a language file changed by a Send/Receive or another
/// program raises no notice here.
/// </summary>
internal static class ProjectLanguageChanges
{
    /// <summary>
    /// Wire name of the network event. Keep identical to the key in <c>platform-scripture.d.ts</c>'s
    /// <c>NetworkEvents</c>.
    /// </summary>
    public const string EventType = "platformScripture.onDidChangeProjectLanguage";

    private const string RegisterEventMethod = "network:registerEvent";

    private static readonly OpenRpcSingleNotificationDocumentation s_eventDocumentation =
        new()
        {
            Notification = new()
            {
                Experimental = true,
                Summary =
                    "Announces that a project's language settings were saved through this backend, "
                    + "such as its alphabet (platformScripture.letterPairs), once per save. Not raised "
                    + "for a language file changed by a Send/Receive or another program.",
                Params =
                [
                    new()
                    {
                        Name = "change",
                        Summary = "{ projectId }: the project whose language changed",
                        Required = true,
                        Schema = new() { Type = "object" },
                    },
                ],
            },
        };

    /// <summary>
    /// Raised, in this process, once for each save of a project's language settings, with the
    /// project's id
    /// </summary>
    public static event Action<string>? LanguageChanged;

    /// <summary>
    /// Registers the network event with its documentation. Best effort: the event can still be
    /// sent if this fails, with a warning that it is unregistered.
    /// </summary>
    public static async Task RegisterEventAsync(PapiClient papiClient)
    {
        try
        {
            bool accepted = await papiClient.SendRequestAsync<bool>(
                RegisterEventMethod,
                [EventType, s_eventDocumentation]
            );
            if (!accepted)
                Console.Error.WriteLine($"Central registry rejected network event '{EventType}'");
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"Failed to register network event '{EventType}'. {ex}");
        }
    }

    /// <summary>
    /// Raises <see cref="LanguageChanged"/> and sends the network event. A handler that throws
    /// doesn't stop the others or the event.
    /// </summary>
    public static void Announce(PapiClient papiClient, string projectId)
    {
        foreach (Action<string> handler in LanguageChanged?.GetInvocationList() ?? [])
        {
            try
            {
                handler(projectId);
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"A {nameof(LanguageChanged)} handler threw: {ex}");
            }
        }
        ThreadingUtils.ObserveTaskLoggingErrorsToStderr(
            papiClient.SendEventAsync(EventType, new ProjectLanguageChanged(projectId)),
            $"Emitting {EventType}"
        );
    }
}
