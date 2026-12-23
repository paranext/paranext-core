using System.Diagnostics;
using System.Diagnostics.CodeAnalysis;
using System.Text;
using Paranext.DataProvider.ParatextUtils;
using Paratext.Data;
using Paratext.Data.Repository;

namespace TestParanextDataProvider.ParatextUtils;

[ExcludeFromCodeCoverage]
internal class UnicodeFolderHgRunnerTests
{
    [Test]
    public void ParatextGlobals_UsesTheRunnerOnWindowsOnly()
    {
        using HgExeRunner runner = Hg.DefaultRunnerCreationFunc("hg", "repository", "merge");

        string expected = OperatingSystem.IsWindows() ? "UnicodeFolderHgRunner" : "HgExeRunner";
        Assert.That(runner.GetType().Name, Is.EqualTo(expected));
    }

    [TestCase(@"--repository ""C:\José\P"" log", @"C:\José\P")]
    [TestCase(@"cat -r 1 ""C:\a b\x.SFM"" -o ""D:\t""", @"C:\a b\x.SFM", @"D:\t")]
    [TestCase(@"pull ""\\server\José\P""", @"\\server\José\P")]
    [TestCase(@"log -r ""outgoing('C:\\José\\P')"" -T x", @"C:\José\P")]
    [TestCase(@"log -r ""heads(!outgoing('C:\José\P'))"" -T x", @"C:\José\P")]
    [TestCase(@"pull ""C:\Users\O'Brien\é""", @"C:\Users\O'Brien\é")]
    [TestCase(@"--config ""a.b=python:C:\é\m.py:merge""", @"C:\é\m.py:merge")]
    [TestCase(@"add ""Notes_José.xml"" -u ""José""")]
    [TestCase(@"pull ""https://example.com/José""")]
    public void ReplacePaths_FindsEachFullPath(string args, params string[] expected)
    {
        List<string> found = [];

        string same = UnicodeFolderHgRunner.ReplacePaths(
            args,
            path =>
            {
                found.Add(path);
                return path;
            }
        );

        Assert.That(found, Is.EqualTo(expected));
        Assert.That(same, Is.EqualTo(args));
    }

    [Test]
    public void ReplacePaths_KeepsBackslashesDoubled()
    {
        Assert.That(
            UnicodeFolderHgRunner.ReplacePaths(
                @"log -r ""outgoing('C:\\José\\P')"" -R ""C:\José\P""",
                _ => @"C:\JOS~1\P"
            ),
            Is.EqualTo(@"log -r ""outgoing('C:\\JOS~1\\P')"" -R ""C:\JOS~1\P""")
        );
    }
}

/// <summary>
/// What the runner does to the file system, and real Mercurial commands where there is a Mercurial:
/// the one beside the program, or one on the path.
/// </summary>
[ExcludeFromCodeCoverage]
[Platform(Include = "Win")]
[NonParallelizable]
internal class UnicodeFolderHgRunnerOnWindowsTests
{
    private string _root = null!;
    private Hg? _previousHg;
    private readonly Dictionary<string, string?> _previousTemp = [];

    [SetUp]
    public void SetUp()
    {
        _root = Path.Combine(
            Path.GetTempPath(),
            $"{FixtureSetup.TEST_FOLDER_PREFIX}-{FixtureSetup.RunId}-{Guid.NewGuid():N}"
        );
        Directory.CreateDirectory(_root);
        _previousHg = Hg.Default;
        foreach (string name in new[] { "TEMP", "TMP" })
            _previousTemp[name] = Environment.GetEnvironmentVariable(name);
    }

    [TearDown]
    public void TearDown()
    {
        Hg.Default = _previousHg;
        foreach ((string name, string? value) in _previousTemp)
            Environment.SetEnvironmentVariable(name, value);
        ParatextGlobals.Initialize(FixtureSetup.TestFolderPath);
        foreach (string file in Directory.EnumerateFiles(_root, "*", SearchOption.AllDirectories))
            File.SetAttributes(file, FileAttributes.Normal);
        Directory.Delete(_root, recursive: true);
    }

    [Test]
    public void RemoveUnfinishedHistory_RemovesEmptyFoldersOnly()
    {
        string repository = Path.Combine(_root, "José");
        Directory.CreateDirectory(Path.Combine(repository, ".hg", "store"));
        Directory.CreateDirectory(Path.Combine(repository, ".hg", "cache"));
        string file = Path.Combine(repository, ".hg", "store", "requires");
        File.WriteAllText(file, "");

        Assert.That(UnicodeFolderHgRunner.RemoveUnfinishedHistory(repository), Is.False);
        Assert.That(File.Exists(file));
        Assert.That(Directory.Exists(Path.Combine(repository, ".hg", "cache")));

        File.Delete(file);
        Assert.That(UnicodeFolderHgRunner.RemoveUnfinishedHistory(repository));
        Assert.That(Directory.Exists(Path.Combine(repository, ".hg")), Is.False);
        Assert.That(Directory.Exists(repository));
    }

    [Test]
    public void RunHg_GivesTheProgramPlainPaths()
    {
        IgnoreWithoutShortNames();
        string repository = Path.Combine(_root, "ทดสอบ");
        Directory.CreateDirectory(repository);
        // The command prompt stands in for Mercurial: it prints where it runs and what it was given
        string prompt = Environment.GetEnvironmentVariable("ComSpec")!;
        using var runner = new UnicodeFolderHgRunner(prompt, repository, prompt);
        runner.Initialize();
        runner.RunHg($"/d /c cd & echo \"{repository}\\01GEN.SFM\"");

        Assert.That(runner.StandardOutput, Does.Contain(@"\01GEN.SFM"));
        Assert.That(Ascii.IsValid(runner.StandardOutput), runner.StandardOutput);
    }

    [TestCase("José")]
    [TestCase("ทดสอบ")]
    public void RunHg_WithoutAShortName_FailsBeforeAnythingRuns(string name)
    {
        // Windows gives a hard link no short name, just as any folder on a drive where short names
        // are switched off. That is the only way to get such a path without administrator rights.
        string target = Path.Combine(_root, "target.txt");
        string pathWithoutShortName = Path.Combine(_root, name);
        File.WriteAllText(target, "");
        string prompt = Environment.GetEnvironmentVariable("ComSpec")!;
        using (
            Process mklink = Process.Start(
                new ProcessStartInfo(prompt)
                {
                    ArgumentList = { "/c", "mklink", "/H", pathWithoutShortName, target },
                    CreateNoWindow = true,
                }
            )!
        )
            mklink.WaitForExit();
        Assert.That(File.Exists(pathWithoutShortName), "the hard link could not be made");
        string marker = Path.Combine(_root, "ran.txt");
        using var runner = new UnicodeFolderHgRunner(prompt, pathWithoutShortName, prompt);
        runner.Initialize();

        var exception = Assert.Throws<HgCommandException>(
            () => runner.RunHg($"/d /c echo ran> \"{marker}\"")
        );

        Assert.That(exception.StdErr, Does.Contain(pathWithoutShortName));
        Assert.That(exception.StdErr, Does.Contain("no short name"));
        Assert.That(File.Exists(marker), Is.False, "the program must not run");
    }

    [Test]
    public void RunHg_GivesAFileOutsideTheProjectByItsShortName()
    {
        IgnoreWithoutShortNames();
        string repository = Path.Combine(_root, "P");
        Directory.CreateDirectory(repository);
        string file = Path.Combine(_root, "José", "Notes_é.txt");
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        File.WriteAllText(file, "");
        string prompt = Environment.GetEnvironmentVariable("ComSpec")!;
        using var runner = new UnicodeFolderHgRunner(prompt, repository, prompt);
        runner.Initialize();

        runner.RunHg($"/d /c echo \"{file}\"");

        string shortFile = UnicodeFolderHgRunner.GetShortPath(file);
        Assert.That(Ascii.IsValid(shortFile), shortFile);
        Assert.That(runner.StandardOutput, Does.Contain($"\"{shortFile}\""));
    }

    [Test]
    public void RunHg_WithAFileOutsideTheProjectWithoutAShortName_FailsBeforeAnythingRuns()
    {
        string repository = Path.Combine(_root, "P");
        Directory.CreateDirectory(repository);
        // A hard link has no short name (see above)
        string target = Path.Combine(_root, "target.txt");
        string file = Path.Combine(_root, "Notes_é.txt");
        File.WriteAllText(target, "");
        string prompt = Environment.GetEnvironmentVariable("ComSpec")!;
        using (
            Process mklink = Process.Start(
                new ProcessStartInfo(prompt)
                {
                    ArgumentList = { "/c", "mklink", "/H", file, target },
                    CreateNoWindow = true,
                }
            )!
        )
            mklink.WaitForExit();
        Assert.That(File.Exists(file), "the hard link could not be made");
        string marker = Path.Combine(_root, "ran.txt");
        using var runner = new UnicodeFolderHgRunner(prompt, repository, prompt);
        runner.Initialize();

        var exception = Assert.Throws<HgCommandException>(
            () => runner.RunHg($"/d /c echo ran> \"{marker}\" & type \"{file}\"")
        );

        Assert.That(exception.StdErr, Does.Contain(file));
        Assert.That(exception.StdErr, Does.Contain("no short name"));
        Assert.That(File.Exists(marker), Is.False, "the program must not run");
    }

    [Test]
    public void RunHg_InAMissingFolder_SaysSo()
    {
        string prompt = Environment.GetEnvironmentVariable("ComSpec")!;
        using var runner = new UnicodeFolderHgRunner(prompt, Path.Combine(_root, "José"), prompt);
        runner.Initialize();

        var exception = Assert.Throws<HgCommandException>(() => runner.RunHg("/d /c ver"));

        Assert.That(exception.StdErr, Does.Contain("does not exist"));
    }

    [Test]
    public void RunHg_WhenMakingTheHistoryAgainFails_SaysSoAndRunsNothingElse()
    {
        IgnoreWithoutShortNames();
        string repository = Path.Combine(_root, "José");
        Directory.CreateDirectory(Path.Combine(repository, ".hg", "store"));
        // Stands in for Mercurial: `init` fails, and any other command leaves a file behind
        string marker = Path.Combine(_root, "ran.txt");
        string program = Path.Combine(_root, "hg.cmd");
        File.WriteAllText(
            program,
            "@echo off\r\n"
                + "echo %* | findstr /c:\" init \" >nul && (echo init failed 1>&2 & exit /b 255)\r\n"
                + $"cd.> \"{marker}\"\r\n"
        );
        using var runner = new UnicodeFolderHgRunner(program, repository, program);
        runner.Initialize();

        var exception = Assert.Throws<HgCommandException>(() => runner.RunHg("status"));

        Assert.That(exception.StdErr, Does.Contain("init failed"));
        Assert.That(File.Exists(marker), Is.False, "the command must not run");
    }

    [Test]
    public void RunHg_LeavesAHistoryInTheMakingAlone()
    {
        IgnoreWithoutShortNames();
        string repository = Path.Combine(_root, "José");
        Directory.CreateDirectory(repository);
        string folder = Path.Combine(repository, ".hg", "store");
        string file = Path.Combine(repository, ".hg", "requires");
        string prompt = Environment.GetEnvironmentVariable("ComSpec")!;

        // Stands in for `hg init`: empty folders first, and the first file two seconds later
        Task init = Task.Run(() =>
        {
            using var runner = new UnicodeFolderHgRunner(prompt, "", prompt);
            runner.Initialize();
            runner.RunHg($"/d /c mkdir \"{folder}\" & ping -n 3 127.0.0.1 >nul & cd.> \"{file}\"");
        });
        Assert.That(() => Directory.Exists(folder), Is.True.After(10000, 20));
        using var other = new UnicodeFolderHgRunner(prompt, repository, prompt);
        other.Initialize();
        other.RunHg("/d /c ver");
        init.Wait();

        Assert.That(File.Exists(file));
    }

    [Test]
    public void RunHg_WaitsForAHistoryInTheMaking()
    {
        IgnoreWithoutShortNames();
        string repository = Path.Combine(_root, "José");
        Directory.CreateDirectory(repository);
        string started = Path.Combine(_root, "started");
        string folder = Path.Combine(repository, ".hg");
        string file = Path.Combine(folder, "requires");
        string prompt = Environment.GetEnvironmentVariable("ComSpec")!;

        // Stands in for `hg init`, which takes a while before it makes anything
        Task init = Task.Run(() =>
        {
            using var runner = new UnicodeFolderHgRunner(prompt, "", prompt);
            runner.Initialize();
            runner.RunHg(
                $"/d /c cd.> \"{started}\" & ping -n 3 127.0.0.1 >nul & mkdir \"{folder}\" & cd.> \"{file}\""
            );
        });
        Assert.That(() => File.Exists(started), Is.True.After(10000, 20));
        using var other = new UnicodeFolderHgRunner(prompt, repository, prompt);
        other.Initialize();
        other.RunHg("/d /c if exist .hg\\requires echo found");
        init.Wait();

        Assert.That(other.StandardOutput, Does.Contain("found"));
    }

    [TestCase("plain")]
    [TestCase("José")]
    [TestCase("Müller")]
    [TestCase("ทดสอบ")]
    [TestCase("Иван")]
    [TestCase("José ทดสอบ Иван")]
    public void Mercurial_WorksInTheFolder(string name)
    {
        UseMercurialOrIgnore();
        string projects = Path.Combine(_root, name);
        Directory.CreateDirectory(projects);
        ParatextGlobals.Initialize(projects);
        string mine = Path.Combine(projects, "Mine");
        string theirs = Path.Combine(projects, "Theirs");
        Directory.CreateDirectory(mine);
        Directory.CreateDirectory(theirs);
        Hg.Default.Init(mine);
        File.WriteAllText(Path.Combine(mine, "01GEN.SFM"), @"\id GEN one");
        File.WriteAllText(Path.Combine(mine, "Notes_José.xml"), "note");
        Hg.Default.Add(mine, "01GEN.SFM", "Notes_José.xml");
        Assert.That(Hg.Default.Commit(mine, "tester", "first: é ท"));
        string first = Hg.Default.GetRevision(mine, "tip").Id;

        Hg.Default.Init(theirs);
        Hg.Default.Pull(theirs, Hg.Default.Bundle(mine));
        Hg.Default.Update(theirs);
        Assert.That(File.ReadAllText(Path.Combine(theirs, "Notes_José.xml")), Is.EqualTo("note"));
        File.WriteAllText(Path.Combine(theirs, "02EXO.SFM"), @"\id EXO theirs");
        Hg.Default.AddRemove(theirs);
        Hg.Default.Commit(theirs, "tester", "theirs");

        File.WriteAllText(Path.Combine(mine, "01GEN.SFM"), @"\id GEN two");
        Hg.Default.Commit(mine, "tester", "mine");
        Assert.That(Hg.Default.GetOutogingRevisions(theirs, mine), Has.Length.EqualTo(1));
        Hg.Default.Pull(mine, theirs);
        Assert.That(Hg.Default.GetHeads(mine), Has.Count.EqualTo(2));
        Hg.Default.Merge(mine, "tip");
        Hg.Default.Commit(mine, "tester", "merged");

        Assert.That(File.Exists(Path.Combine(mine, "02EXO.SFM")));
        Assert.That(
            Hg.Default.GetTextFileRevision(mine, first, "01GEN.SFM"),
            Does.Contain("GEN one")
        );
        Assert.That(Hg.Default.GetLog(mine, null, null), Has.Count.EqualTo(4));
        Assert.That(
            Hg.Default.GetStatuses(mine, null, null).Values,
            Is.All.EqualTo(Hg.FileStatus.Clean)
        );
        Assert.That(Hg.Default.Verify(mine), Is.Null);
    }

    [TestCase("plain", "plain temp")]
    [TestCase("plain", "José temp")]
    [TestCase("plain", "ทดสอบ temp")]
    [TestCase("José", "José temp")]
    [TestCase("ทดสอบ", "ทดสอบ temp")]
    public void Mercurial_MergesTheSameBookChangedByBoth(string name, string temp)
    {
        UseMercurialOrIgnore();
        string projects = Path.Combine(_root, name);
        (string mine, string theirs) = MakeTwoProjects(projects, "Mine", "Theirs");
        string tempFolder = Path.Combine(_root, temp);
        Directory.CreateDirectory(tempFolder);
        Environment.SetEnvironmentVariable("TEMP", tempFolder);
        Environment.SetEnvironmentVariable("TMP", tempFolder);

        File.WriteAllText(Path.Combine(theirs, "01GEN.SFM"), @"\id GEN theirs");
        File.WriteAllText(Path.Combine(theirs, "02EXO.SFM"), @"\id EXO theirs");
        Hg.Default.AddRemove(theirs);
        Hg.Default.Commit(theirs, "tester", "theirs");
        File.WriteAllText(Path.Combine(mine, "01GEN.SFM"), @"\id GEN mine");
        Hg.Default.Commit(mine, "tester", "mine");
        Hg.Default.Pull(mine, theirs);
        Hg.Default.Merge(mine, "tip");

        // The stand-in for ParatextData's merge tool writes down what it was given
        Assert.That(
            File.ReadAllText(Path.Combine(mine, ".hg", "merged.txt")),
            Is.EqualTo(@"\id GEN mine|\id GEN one|\id GEN theirs")
        );
        Hg.Default.Commit(mine, "tester", "merged");
        Assert.That(Hg.Default.GetHeads(mine), Has.Count.EqualTo(1));
        Assert.That(
            Hg.Default.RunCommand(mine, "log -r tip --template \"{p2rev} {files}\"").StdOut,
            Does.Match(@"^\d+ ").And.Not.Contain("02EXO.SFM"),
            "the version has both sides as parents, and the other book isn't a change of mine"
        );
        Assert.That(
            Hg.Default.GetStatuses(mine, null, null).Values,
            Is.All.EqualTo(Hg.FileStatus.Clean)
        );
        Assert.That(Directory.GetFileSystemEntries(tempFolder), Is.Empty);
    }

    [TestCase("plain")]
    [TestCase("José")]
    public void Mercurial_WorksInAProjectFolderWithSuchLettersItself(string name)
    {
        UseMercurialOrIgnore();
        string projects = Path.Combine(_root, name);
        (string mine, string theirs) = MakeTwoProjects(projects, "Müller", "ทดสอบ");

        Assert.That(Directory.Exists(Path.Combine(projects, ".hg")), Is.False);
        Assert.That(Directory.Exists(Path.Combine(theirs, ".hg")));
        File.WriteAllText(Path.Combine(mine, "01GEN.SFM"), @"\id GEN mine");
        Hg.Default.Commit(mine, "tester", "mine");
        Hg.Default.Push(mine, theirs);
        Assert.That(
            Hg.Default.GetRevision(theirs, "tip").Id,
            Is.EqualTo(Hg.Default.GetRevision(mine, "tip").Id)
        );
    }

    [Test]
    public void Mercurial_ReadsAHistoryMadeInAPlainFolder_AsItWas()
    {
        UseMercurialOrIgnore();
        string plain = Path.Combine(_root, "plain");
        string project = Path.Combine(plain, "P");
        Directory.CreateDirectory(project);
        ParatextGlobals.Initialize(plain);
        // The history is made by ParatextData's own runner, not by ours
        Func<string, string, string, HgExeRunner> runner = Hg.DefaultRunnerCreationFunc;
        Hg.DefaultRunnerCreationFunc = (install, repository, merge) =>
            new HgExeRunner(install, repository, merge);
        string files;
        string revision;
        try
        {
            Hg.Default.Init(project);
            File.WriteAllText(Path.Combine(project, "Notes_José.xml"), "note");
            Hg.Default.Add(project, "Notes_José.xml");
            Hg.Default.Commit(project, "tester", "before");
            (files, revision) = Describe(project);
        }
        finally
        {
            Hg.DefaultRunnerCreationFunc = runner;
        }

        Assert.That(Describe(project), Is.EqualTo((files, revision)), "in the plain folder");

        string moved = Path.Combine(_root, "José");
        Directory.Move(plain, moved);
        ParatextGlobals.Initialize(moved);
        project = Path.Combine(moved, "P");
        Assert.That(Describe(project), Is.EqualTo((files, revision)), "in the folder José");

        static (string, string) Describe(string project) =>
            (
                Hg.Default.RunCommand(project, "status -marduc").StdOut,
                Hg.Default.GetRevision(project, "tip").Id
            );
    }

    [Test]
    public void Mercurial_FinishesAHistoryThatCouldNotBeMadeBefore()
    {
        UseMercurialOrIgnore();
        string projects = Path.Combine(_root, "José");
        string project = Path.Combine(projects, "P");
        string normal = Path.Combine(projects, "Normal");
        Directory.CreateDirectory(Path.Combine(project, ".hg", "store"));
        Directory.CreateDirectory(Path.Combine(project, ".hg", "cache"));
        Directory.CreateDirectory(normal);
        ParatextGlobals.Initialize(projects);
        File.WriteAllText(Path.Combine(project, "01GEN.SFM"), @"\id GEN");

        Hg.Default.Add(project, "01GEN.SFM");
        Assert.That(Hg.Default.Commit(project, "tester", "first"));
        Hg.Default.Init(normal);

        Assert.That(Requirements(project), Is.EqualTo(Requirements(normal)));

        static string Requirements(string project) =>
            string.Join(
                "\n",
                Directory
                    .GetFiles(Path.Combine(project, ".hg"), "requires", SearchOption.AllDirectories)
                    .Select(File.ReadAllText)
            );
    }

    /// <summary>Two projects with the same first version, which has one book</summary>
    private static (string Mine, string Theirs) MakeTwoProjects(
        string projects,
        string mineName,
        string theirsName
    )
    {
        string mine = Path.Combine(projects, mineName);
        string theirs = Path.Combine(projects, theirsName);
        Directory.CreateDirectory(mine);
        Directory.CreateDirectory(theirs);
        ParatextGlobals.Initialize(projects);
        Hg.Default.Init(mine);
        Hg.Default.Init(theirs);
        File.WriteAllText(Path.Combine(mine, "01GEN.SFM"), @"\id GEN one");
        Hg.Default.Add(mine, "01GEN.SFM");
        Hg.Default.Commit(mine, "tester", "first");
        Hg.Default.Pull(theirs, mine);
        Hg.Default.Update(theirs);
        return (mine, theirs);
    }

    private void IgnoreWithoutShortNames()
    {
        string folder = Path.Combine(_root, "é");
        Directory.CreateDirectory(folder);
        if (!Ascii.IsValid(UnicodeFolderHgRunner.GetShortPath(folder)))
            Assert.Ignore("Short names are switched off on the drive with the temporary folder");
        Directory.Delete(folder);
    }

    private void UseMercurialOrIgnore()
    {
        IgnoreWithoutShortNames();
        string? hg = new[]
        {
            Path.Combine(AppContext.BaseDirectory, "Repository", "HgResources", "Mercurial"),
        }
            .Concat((Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator))
            .Where(folder => folder.Length > 0)
            .Select(folder => Path.Combine(folder, "hg.exe"))
            .FirstOrDefault(File.Exists);
        if (hg is null)
        {
            Assert.Ignore("There is no Mercurial beside the program or on the path");
            return;
        }

        // Stand-ins for the files that come with the Mercurial of an application built on this one
        string resources = Path.Combine(_root, "resources");
        Directory.CreateDirectory(resources);
        File.WriteAllText(Path.Combine(resources, "Mercurial.ini.pt7"), "");
        File.WriteAllText(
            Path.Combine(resources, "ParatextMerge.py"),
            """
            import os

            def merge(ui, repo, args, **kwargs):
                texts = [open(path, 'rb').read() for path in args[:3]]
                with open(os.path.join(repo.root, b'.hg', b'merged.txt'), 'wb') as merged:
                    merged.write(b'|'.join(texts))
                return False
            """
        );
        File.WriteAllText(Path.Combine(resources, "changedChapter.py"), "");
        File.WriteAllText(
            Path.Combine(resources, "revisionStyle.sty"),
            "changeset = \"<HgRevision><Id>{node}</Id></HgRevision>\\n\"\n"
        );
        Hg.Default = new Hg(hg, Path.Combine(resources, "ParatextMerge.py"), resources);
    }
}
