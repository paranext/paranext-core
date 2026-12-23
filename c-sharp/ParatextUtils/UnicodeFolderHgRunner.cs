using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using Paratext.Data;
using Paratext.Data.Repository;

namespace Paranext.DataProvider.ParatextUtils;

/// <summary>
/// Lets Mercurial on Windows work in folders with letters outside ASCII, such as
/// <c>C:\Users\José</c>. It reads paths in the system's old code page while ParatextData tells it
/// everything is UTF-8, so it fails there. This gives it the short name (<c>C:\Users\JOS~1</c>).
/// Where all folders have plain letters, Mercurial runs as before (a Windows temporary folder with
/// such letters is still replaced by ParatextData's own).
/// <para>
/// Not a UTF-8 code page for Mercurial: files such as <c>Notes_José.xml</c> in existing histories
/// would show as deleted.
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

    /// <summary>
    /// Held while this process makes a history, so that no command runs in one half made, or takes
    /// it for an unfinished one
    /// </summary>
    private static readonly object s_initLock = new();

    /// <summary>Make ParatextData use this runner. Does nothing on macOS and Linux.</summary>
    public static void Install()
    {
        if (OperatingSystem.IsWindows())
            Hg.DefaultRunnerCreationFunc = (installPath, repository, mergePath) =>
                new UnicodeFolderHgRunner(installPath, repository, mergePath);
    }

    public override void InitializeEnvironment(Dictionary<string, string> environment)
    {
        base.InitializeEnvironment(environment);
        foreach (string name in environment.Keys.ToList())
            environment[name] = ShortenPath(environment[name]);

        // Mercurial writes the files to merge in the temporary folder. ParatextData has one beside
        // the projects for such files.
        string[] tempVariableNames = ["TMPDIR", "TEMP", "TMP"];
        if (
            tempVariableNames.Any(name =>
                !Ascii.IsValid(Environment.GetEnvironmentVariable(name) ?? "")
            )
        )
            foreach (string name in tempVariableNames)
                environment[name] = ShortenPath(Hg.TemporaryFolder);
    }

    public override void RunHg(string args)
    {
        // ParatextData gives no repository with `init`, only the path in the arguments
        if (_repository.Length == 0)
        {
            lock (s_initLock)
                RunWithShortPaths(args);
            return;
        }

        if (!Ascii.IsValid(_repository))
        {
            // Fails before the unfinished history goes when Windows has no short name
            ShortenPath(_repository);
            lock (s_initLock)
            {
                if (RemoveUnfinishedHistory(_repository))
                    MakeHistoryAgain();
            }
        }
        RunWithShortPaths(args);
    }

    /// <exception cref="HgCommandException"><c>init</c> failed, so no other command may run</exception>
    private void MakeHistoryAgain()
    {
        // The same format options as ParatextData's own init (Hg.cs), which this stands in for
        RunWithShortPaths(
            $"--encoding utf-8 --config format.dotencode=0 init {Hg.InitFlags} \"{_repository}\""
        );
        if (ExitCode != 0)
            throw Fail(
                $"Could not make the history in '{_repository}' again: {StandardError}",
                _repository,
                ExitCode,
                StandardOutput
            );
    }

    private void RunWithShortPaths(string args)
    {
        string shortArgs = ReplacePaths(args, ShortenPath);
        string shortInstallPath = ShortenPath(_installPath);
        string shortRepository = ShortenPath(_repository);
        if (shortArgs == args && shortInstallPath == _installPath && shortRepository == _repository)
        {
            base.RunHg(args);
            return;
        }

        Dictionary<string, string> environment = [];
        InitializeEnvironment(environment);
        ExecutableFullPath = shortInstallPath;
        Run(
            shortRepository.StartsWith("http", StringComparison.Ordinal) ? "" : shortRepository,
            $"{shortArgs} --config \"extensions.keepShortPaths={ShortenPath(s_extensionPath)}\"",
            environment
        );
    }

    /// <summary>
    /// Replace each full path in command line arguments. A path ends where its quotation marks do,
    /// and may have its backslashes doubled, as inside a Mercurial revision set.
    /// <para>
    /// The pattern has two alternatives. One finds a drive or network path that follows a single
    /// quotation mark, as in a revision set, and runs to the next quotation mark of either kind. The
    /// other finds a drive path that is not part of a longer word, or a network path that follows a
    /// double quotation mark or an equals sign, and runs to the next double quotation mark.
    /// </para>
    /// </summary>
    internal static string ReplacePaths(string args, Func<string, string> replace) =>
        Regex.Replace(
            args,
            @"(?<=')(?:[A-Za-z]:\\|\\\\)[^'""]*|(?<![A-Za-z'])(?:[A-Za-z]:\\|(?<=[""=])\\\\)[^""]*",
            match =>
            {
                bool isDoubled = Regex.IsMatch(match.Value, @"^(?:[A-Za-z]:\\\\|\\\\\\\\)");
                string path = isDoubled ? match.Value.Replace(@"\\", @"\") : match.Value;
                string replaced = replace(path);
                return isDoubled ? replaced.Replace(@"\", @"\\") : replaced;
            }
        );

    /// <summary>
    /// The path with its folder's short name, such as <c>C:\Users\JOS~1</c>. Everything inside the
    /// repository stays as it is: those names are in the history. A file outside it with letters
    /// outside ASCII in its name gets its own short name too.
    /// </summary>
    /// <exception cref="HgCommandException">
    /// The path would still have letters outside ASCII where Mercurial reads them. It must not run
    /// then: it drops letters it can't read, and can so work in another folder or file.
    /// </exception>
    private string ShortenPath(string path)
    {
        if (Ascii.IsValid(path) || !Path.IsPathFullyQualified(path))
            return path;

        string repository = Path.TrimEndingDirectorySeparator(_repository);
        bool isInRepository =
            repository.Length > 0
            && (path + @"\").StartsWith(repository + @"\", StringComparison.OrdinalIgnoreCase);
        string folder = isInRepository ? repository : path;
        // What doesn't exist yet: the file or folder that Mercurial is to make
        if (!isInRepository)
            while (!Directory.Exists(folder) && Path.GetDirectoryName(folder) is { } parent)
                folder = parent;

        string rest = path[folder.Length..];
        // A file outside the repository: Mercurial would drop letters of its name too
        bool isOutsideFile = !isInRepository && !Ascii.IsValid(rest);
        bool isMissing = isInRepository
            ? !Path.Exists(folder)
            : isOutsideFile && !File.Exists(path);
        if (isMissing)
            throw CannotRun(path, "it does not exist");
        if (isOutsideFile)
            (folder, rest) = (path, "");
        string shortFolder = Ascii.IsValid(folder) ? folder : GetShortPath(folder);
        if (!Ascii.IsValid(shortFolder))
            throw CannotRun(path, $"Windows has no short name for '{folder}'");
        return shortFolder + rest;
    }

    private HgCommandException CannotRun(string path, string reason) =>
        Fail(
            $"Project history does not work in '{path}': the path has letters that Mercurial cannot "
                + $"read, and {reason}.",
            _repository
        );

    /// <summary>
    /// Logs the message and makes the exception through which ParatextData's handling of failed
    /// Mercurial commands sees it. A diagnostic for logs and error reports, like Mercurial's own
    /// messages: not localized.
    /// </summary>
    private static HgCommandException Fail(
        string message,
        string repository,
        int exitCode = 255,
        string standardOutput = ""
    )
    {
        Console.Error.WriteLine(message);
        return new HgCommandException(exitCode, message, standardOutput, message, repository);
    }

    private static bool HasUnfinishedHistory(string repository)
    {
        string history = Path.Combine(repository, ".hg");
        return Directory.Exists(history)
            && !Directory.EnumerateFiles(history, "*", SearchOption.AllDirectories).Any();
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
        // Deepest first and never recursive, so a file that appears meanwhile stops it
        string history = Path.Combine(repository, ".hg");
        try
        {
            if (!HasUnfinishedHistory(repository))
                return false;

            foreach (
                string folder in Directory
                    .GetDirectories(history, "*", SearchOption.AllDirectories)
                    .OrderByDescending(folder => folder.Length)
            )
                Directory.Delete(folder, recursive: false);
            Directory.Delete(history, recursive: false);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            throw Fail(
                $"Could not remove the unfinished history in '{repository}': {ex.Message}",
                repository
            );
        }
        return true;
    }

    /// <summary>The short path, or the long one where Windows has no short name</summary>
    internal static string GetShortPath(string path)
    {
        char[] buffer = new char[short.MaxValue];
        uint length = GetShortPathNameW(path, buffer, (uint)buffer.Length);
        return length == 0 || length > buffer.Length ? path : new string(buffer, 0, (int)length);
    }

    // Not LibraryImport: that needs unsafe code enabled for the whole project, for one call
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    private static extern uint GetShortPathNameW(
        string longPath,
        [Out] char[] shortPath,
        uint bufferSize
    );
}
