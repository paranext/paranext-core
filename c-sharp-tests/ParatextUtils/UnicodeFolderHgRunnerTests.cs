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
    private const string SHORT = @"C:\JOS~1";

    [Test]
    public void ParatextGlobals_UsesTheRunnerOnWindowsOnly()
    {
        using HgExeRunner runner = Hg.DefaultRunnerCreationFunc("hg", "repository", "merge");

        string expected = OperatingSystem.IsWindows() ? "UnicodeFolderHgRunner" : "HgExeRunner";
        Assert.That(runner.GetType().Name, Is.EqualTo(expected));
    }

    [TestCase(@"--repository ""C:\José\P"" log", @"--repository ""C:\JOS~1\P"" log")]
    [TestCase(@"--repository ""C:\José"" log", @"--repository ""C:\JOS~1"" log")]
    [TestCase(@"c:\josé\P", @"C:\JOS~1\P")]
    [TestCase(@"C:\José", SHORT)]
    [TestCase(@"log -r ""outgoing('C:\\José\\P')""", @"log -r ""outgoing('C:\\JOS~1\\P')""")]
    [TestCase(@"pull ""C:\José2\P""", @"pull ""C:\José2\P""")]
    [TestCase(@"add ""Notes_José.xml"" -u ""José""", @"add ""Notes_José.xml"" -u ""José""")]
    public void ReplaceFolder_ReplacesOnlyThatFolder(string arguments, string expected)
    {
        Assert.That(
            UnicodeFolderHgRunner.ReplaceFolder(arguments, @"C:\José", SHORT),
            Is.EqualTo(expected)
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

    [SetUp]
    public void SetUp()
    {
        _root = Path.Combine(
            Path.GetTempPath(),
            $"{FixtureSetup.TEST_FOLDER_PREFIX}-{FixtureSetup.RunId}-{Guid.NewGuid():N}"
        );
        Directory.CreateDirectory(_root);
        _previousHg = Hg.Default;
    }

    [TearDown]
    public void TearDown()
    {
        Hg.Default = _previousHg;
        ParatextGlobals.Initialize(FixtureSetup.TestFolderPath);
        foreach (string file in Directory.EnumerateFiles(_root, "*", SearchOption.AllDirectories))
            File.SetAttributes(file, FileAttributes.Normal);
        Directory.Delete(_root, recursive: true);
    }

    [Test]
    public void FindUnreadableFolders_OnlyOutermostFoldersWithSuchLetters()
    {
        Assert.That(
            UnicodeFolderHgRunner.FindUnreadableFolders(
                [
                    @"C:\José\Projects\P",
                    @"C:\José\Projects\",
                    null,
                    "",
                    "https://example.com/é",
                    @"C:\Program Files\App",
                    @"D:\ทดสอบ",
                    @"C:\José\Projects2",
                ]
            ),
            Is.EquivalentTo(new[] { @"D:\ทดสอบ", @"C:\José\Projects", @"C:\José\Projects2" })
        );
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

    private void UseMercurialOrIgnore()
    {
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
            "def merge(ui, repo, args, **kwargs):\n    return False\n"
        );
        File.WriteAllText(Path.Combine(resources, "changedChapter.py"), "");
        File.WriteAllText(
            Path.Combine(resources, "revisionStyle.sty"),
            "changeset = \"<HgRevision><Id>{node}</Id></HgRevision>\\n\"\n"
        );
        Hg.Default = new Hg(hg, Path.Combine(resources, "ParatextMerge.py"), resources);
    }
}
