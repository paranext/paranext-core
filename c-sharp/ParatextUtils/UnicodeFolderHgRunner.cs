using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using Paratext.Data;
using Paratext.Data.Repository;

namespace Paranext.DataProvider.ParatextUtils;

/// <summary>
/// Runs Mercurial on Windows so that it also works when a folder it is given has letters outside
/// ASCII, such as the user's name in <c>C:\Users\José</c>. Mercurial reads paths in the system's old
/// code page while ParatextData tells it that everything is UTF-8, so every command fails there.
/// This gives it the folder's short name instead (<c>C:\Users\JOS~1</c>). Where all folders have
/// plain letters, nothing changes.
/// <para>
/// Not the UTF-8 code page for the Mercurial process: existing histories hold file names such as
/// <c>Notes_José.xml</c> in the old code page, and would show those files as deleted.
/// </para>
/// </summary>
internal sealed class UnicodeFolderHgRunner(string installPath, string repository, string mergePath)
    : HgExeRunner(installPath, repository, mergePath)
{
    private static readonly string s_extensionPath = Path.Combine(
        AppContext.BaseDirectory,
        "assets",
        "HgResources",
        "keepShortPaths.py"
    );

    /// <summary>Make ParatextData use this runner. Does nothing on macOS and Linux.</summary>
    public static void Install()
    {
        if (OperatingSystem.IsWindows())
            Hg.DefaultRunnerCreationFunc = (installPath, repository, mergePath) =>
                new UnicodeFolderHgRunner(installPath, repository, mergePath);
    }

    public override void RunHg(string args)
    {
        List<string> folders = FindUnreadableFolders(
            [
                ScrTextCollection.SettingsDirectory,
                AppContext.BaseDirectory,
                Path.GetDirectoryName(_installPath),
                Path.GetDirectoryName(_mergePath),
                _repository,
            ]
        );
        if (folders.Count == 0)
        {
            base.RunHg(args);
            return;
        }

        Dictionary<string, string> shortFolders = folders.ToDictionary(
            folder => folder,
            GetShortFolder
        );
        if (RemoveUnfinishedHistory(_repository))
            RunWithShortFolders(
                "--encoding utf-8 --config format.dotencode=0 "
                    + $"init {Hg.InitFlags} \"{_repository}\"",
                shortFolders
            );
        RunWithShortFolders(args, shortFolders);
    }

    private void RunWithShortFolders(string args, Dictionary<string, string> shortFolders)
    {
        string Shorten(string text) =>
            shortFolders.Aggregate(
                text,
                (current, folder) => ReplaceFolder(current, folder.Key, folder.Value)
            );

        Dictionary<string, string> environment = [];
        InitializeEnvironment(environment);
        foreach (string name in environment.Keys.ToList())
            environment[name] = Shorten(environment[name]);

        ExecutableFullPath = Shorten(_installPath);
        Run(
            _repository.StartsWith("http", StringComparison.Ordinal) ? "" : Shorten(_repository),
            Shorten($"{args} --config \"extensions.keepShortPaths={s_extensionPath}\""),
            environment
        );
    }

    /// <summary>
    /// The folders whose path has letters outside ASCII, each once, without those inside another
    /// </summary>
    internal static List<string> FindUnreadableFolders(IEnumerable<string?> folders)
    {
        List<string> found = [];
        foreach (
            string folder in folders
                .OfType<string>()
                .Where(folder => !Ascii.IsValid(folder) && Path.IsPathFullyQualified(folder))
                .Select(Path.TrimEndingDirectorySeparator)
                .OrderBy(folder => folder.Length)
        )
            if (!found.Exists(outer => ReplaceFolder(folder, outer, "") != folder))
                found.Add(folder);
        return found;
    }

    /// <summary>
    /// Replace a folder's path in command line arguments with another, also where the backslashes
    /// are doubled, as in a path inside a Mercurial revision set. Leaves a folder alone whose name
    /// only starts the same.
    /// </summary>
    internal static string ReplaceFolder(string text, string folder, string replacement)
    {
        foreach (string separator in new[] { @"\\", @"\" })
            text = Regex.Replace(
                text,
                Regex.Escape(folder.Replace(@"\", separator)) + @"(?=[\\/""']|$)",
                _ => replacement.Replace(@"\", separator),
                RegexOptions.IgnoreCase | RegexOptions.CultureInvariant
            );
        return text;
    }

    /// <summary>
    /// Remove what a failed <c>hg init</c> left in a folder with letters outside ASCII: a
    /// <c>.hg</c> of empty folders. Mercurial would take it for a history in its oldest format.
    /// Removes nothing at all if there is any file in it. Not a write to the project's text, so it
    /// takes no write lock: only empty folders of the history go.
    /// </summary>
    /// <returns>Whether there was one, so that the history has to be made again</returns>
    internal static bool RemoveUnfinishedHistory(string repository)
    {
        string history = Path.Combine(repository, ".hg");
        if (
            Ascii.IsValid(repository)
            || !Directory.Exists(history)
            || Directory.EnumerateFiles(history, "*", SearchOption.AllDirectories).Any()
        )
            return false;

        // Deepest first and never recursive, so a file that appears meanwhile stops it
        foreach (
            string folder in Directory
                .GetDirectories(history, "*", SearchOption.AllDirectories)
                .OrderByDescending(folder => folder.Length)
        )
            Directory.Delete(folder, recursive: false);
        Directory.Delete(history, recursive: false);
        return true;
    }

    /// <summary>The short path of a folder, such as <c>C:\Users\JOS~1</c></summary>
    /// <exception cref="HgCommandException">
    /// The folder has no short name in plain letters, as on a drive where short names are switched
    /// off. Don't run Mercurial with the long path then: it drops letters it can't read, and can so
    /// work in another folder.
    /// </exception>
    private string GetShortFolder(string folder)
    {
        char[] buffer = new char[short.MaxValue];
        uint length = GetShortPathNameW(folder, buffer, (uint)buffer.Length);
        string shortFolder = new(buffer, 0, (int)Math.Min(length, buffer.Length));
        if (shortFolder.Length > 0 && Ascii.IsValid(shortFolder))
            return shortFolder;

        string message =
            $"Project history does not work in '{folder}': its path has letters that Mercurial "
            + "cannot read, and Windows has no short name for it.";
        Console.Error.WriteLine(message);
        throw new HgCommandException(255, message, "", message, _repository);
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    private static extern uint GetShortPathNameW(
        string longPath,
        [Out] char[] shortPath,
        uint bufferSize
    );
}
