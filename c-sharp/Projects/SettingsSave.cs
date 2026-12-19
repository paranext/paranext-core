using Paratext.Data.ProjectSettingsAccess;

namespace Paranext.DataProvider.Projects;

/// <summary>Saves a change to several of a project's settings as one</summary>
internal static class SettingsSave
{
    /// <summary>
    /// Makes the changes <paramref name="write"/> makes in memory, then saves Settings.xml once,
    /// without notifying: the caller notifies when it releases its lock. If either step fails, the
    /// settings in memory are put back as they were and the error is thrown on, so later reads, and
    /// the next save of any setting, don't carry changes that weren't saved.
    /// </summary>
    public static void WriteAllOrNothing(ProjectSettings settings, Action<ProjectSettings> write)
    {
        var before = new Dictionary<string, string>(settings.ParametersDictionary);
        try
        {
            write(settings);
            // SR-write-gate: exempt — reached only through SetProjectSetting, which enters the gate
            settings.Save(false);
        }
        catch
        {
            foreach (string name in settings.ParametersDictionary.Keys.Except(before.Keys).ToList())
                settings.RemoveSetting(name);
            foreach (var (name, value) in before)
            {
                if (settings.ParametersDictionary.GetValueOrDefault(name) != value)
                    settings.SetSetting(name, value);
            }
            throw;
        }
    }
}
