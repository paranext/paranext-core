using System.Diagnostics;
using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Paranext.DataProvider.Checks;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Services;
using Paratext.Data;
using Paratext.Data.Checking;
using Paratext.Data.ProjectFileAccess;
using SIL.Scripture;

namespace TestParanextDataProvider.Projects;

/// <summary>
/// The <c>platformScripture.quotationRules</c> project setting on an on-disk copy of the bundled
/// sample project, which stores Paratext 9's usual English Quotation rules: what Settings.xml holds
/// after a save, and what the Quotations check does with it.
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
[NonParallelizable]
internal class QuotationRulesSettingOnDiskTests
{
    private static readonly string s_quotationCheckId = CheckType.Quotation.InternalValue;

    private SampleProjectInTempDir _sample = null!;
    private DummyParatextProjectDataProvider _provider = null!;

    [SetUp]
    public async Task SetUpAsync()
    {
        _sample = SampleProjectInTempDir.Install();
        // ParatextData caches a text parser per project id, and every copy of the sample has the
        // same id, so a copy an earlier test read can leave its parser behind, reading that copy's
        // deleted folder. Reloading makes this copy read its own files.
        Project.Reload();
        // SetProjectSetting asks the settings service whether a value is valid before writing it
        await _sample.Client.RegisterRequestHandlerAsync(
            "object:ProjectSettingsService.isValid",
            new Func<string, object?, object?, object?, bool>(
                (key, newValue, currentValue, allChanges) => true
            ),
            null
        );
        _provider = new DummyParatextProjectDataProvider(
            "quotationRulesOnDisk",
            _sample.Client,
            _sample.LocalProjects.GetAllProjectDetails().Single(),
            _sample.LocalProjects
        );
    }

    [TearDown]
    public void TearDown()
    {
        _sample?.Dispose();
    }

    private static ScrText Project => SampleProjectInTempDir.Project;

    private QuotationRules GetRules() =>
        (QuotationRules)_provider.GetProjectSetting(ProjectSettingsNames.PB_QUOTATION_RULES)!;

    private void SaveRules(QuotationRules rules) =>
        _provider.SetProjectSetting(
            ProjectSettingsNames.PB_QUOTATION_RULES,
            JsonSerializer.SerializeToElement(
                rules,
                (
                    (StreamJsonRpc.SystemTextJsonFormatter)
                        Paranext.DataProvider.JsonUtils.SerializationOptions.CreateJsonRpcMessageFormatter()
                ).JsonSerializerOptions
            )
        );

    private static QuotationRules WithFirstLevel(QuotationRules rules, QuotationLevel firstLevel) =>
        rules with
        {
            Levels = [firstLevel, rules.Levels[1], rules.Levels[2]],
        };

    private static QuotationLevel Level(string open, string continuer, string close) =>
        new()
        {
            Open = open,
            Continuer = continuer,
            Close = close,
        };

    private string SettingsXml() =>
        File.ReadAllText(Path.Join(_sample.ProjectFolder, "Settings.xml"));

    [Test]
    public void Get_TheSampleProjectsUsualEnglishRules_ReturnsThemAsStored()
    {
        QuotationRules rules = GetRules();

        Assert.That(
            rules.Levels,
            Is.EqualTo(new[] { Level("“", "“", "”"), Level("‘", "‘", "’"), Level("“", "“", "”") })
        );
        Assert.That(rules.ContinueAt, Is.EqualTo("p p/q1 b/q1"));
        Assert.That(rules.ClosesAllLevels, Is.False);
        Assert.That(rules.ListAllMarksNearErrors, Is.False);
    }

    [Test]
    public void Set_FirstLevelEmpty_WritesSettingsXmlOnceWithNoneUnderQuotes()
    {
        QuotationRules rules = GetRules();
        int settingsWrites = 0;
        void CountSettingsWrites(ScrText scrText, string relFilePath, FileChangeType changeType)
        {
            if (
                scrText == Project
                && string.Equals(relFilePath, "Settings.xml", StringComparison.OrdinalIgnoreCase)
            )
                Interlocked.Increment(ref settingsWrites);
        }
        ProjectFileManager.FileChanged += CountSettingsWrites;
        try
        {
            SaveRules(WithFirstLevel(rules, Level("", "", "")));
        }
        finally
        {
            ProjectFileManager.FileChanged -= CountSettingsWrites;
        }

        Assert.That(settingsWrites, Is.EqualTo(1));
        Assert.That(SettingsXml(), Does.Contain("<Quotes>none</Quotes>"));
    }

    /// <summary>
    /// A save that can't write Settings.xml leaves the rules in memory as they were, so later reads,
    /// and the next save of any setting, don't carry what wasn't saved
    /// </summary>
    [Test]
    public void Set_SettingsXmlCannotBeWritten_IsRefusedAndKeepsTheRulesAsBefore()
    {
        // Returning here also tells the platform analyzer the Unix file-mode calls below are guarded
        if (OperatingSystem.IsWindows())
        {
            Assert.Ignore("Read-only Unix file modes make Settings.xml unwritable here");
            return;
        }
        QuotationRules before = GetRules();
        string settingsXmlPath = Path.Join(_sample.ProjectFolder, "Settings.xml");
        string settingsXmlBefore = SettingsXml();
        while (_sample.Client.SentEventCount > 0)
            _ = _sample.Client.NextSentEvent;
        var folderMode = File.GetUnixFileMode(_sample.ProjectFolder);
        var fileMode = File.GetUnixFileMode(settingsXmlPath);
        File.SetUnixFileMode(settingsXmlPath, UnixFileMode.UserRead);
        File.SetUnixFileMode(
            _sample.ProjectFolder,
            UnixFileMode.UserRead | UnixFileMode.UserExecute
        );
        try
        {
            Assert.That(
                () =>
                    SaveRules(WithFirstLevel(before, Level("", "", "")) with { ContinueAt = "q1" }),
                Throws.InstanceOf<InvalidOperationException>()
            );
        }
        finally
        {
            File.SetUnixFileMode(_sample.ProjectFolder, folderMode);
            File.SetUnixFileMode(settingsXmlPath, fileMode);
        }

        Assert.Multiple(() =>
        {
            Assert.That(
                JsonSerializer.Serialize(GetRules()),
                Is.EqualTo(JsonSerializer.Serialize(before))
            );
            Assert.That(Project.Settings.Quotes.Begin, Is.EqualTo("“"), "the loaded project");
            Assert.That(SettingsXml(), Is.EqualTo(settingsXmlBefore));
            Assert.That(_sample.Client.SentEventCount, Is.Zero, "no setting update is sent");
        });
    }

    /// <summary>Runs the Quotations check over a book and returns its results</summary>
    private static List<CheckRunResult> RunQuotations(
        CheckRunner runner,
        string projectId,
        int bookNum
    )
    {
        var jobId = runner.BeginCheckJob(
            new CheckJobScope
            {
                CheckIds = [s_quotationCheckId],
                InputRanges =
                [
                    new InputRange(
                        projectId,
                        new VerseRef(bookNum, 1, 1),
                        new VerseRef(
                            bookNum,
                            InputRange.MAX_CHAPTER_OR_VERSE_NUM,
                            InputRange.MAX_CHAPTER_OR_VERSE_NUM
                        )
                    ),
                ],
            }
        );

        var results = new List<CheckRunResult>();
        var stopwatch = Stopwatch.StartNew();
        while (stopwatch.Elapsed < TimeSpan.FromSeconds(60))
        {
            var report = runner.RetrieveCheckJobUpdate(jobId, 10_000);
            if (report.NextResults != null)
                results.AddRange(report.NextResults);
            if (report.Status != CheckJobStatus.Queued && report.Status != CheckJobStatus.Running)
            {
                Assert.That(report.Status, Is.EqualTo(CheckJobStatus.Completed), report.Error);
                Assert.That(report.CheckErrors, Is.Null);
                var tail = runner.RetrieveCheckJobUpdate(jobId, 10_000);
                if (tail.NextResults != null)
                    results.AddRange(tail.NextResults);
                return results;
            }
            Thread.Sleep(20);
        }
        throw new TimeoutException($"Check job {jobId} did not finish within 60 seconds");
    }

    [Test]
    public void Set_ClosingMarkChanged_TheNextQuotationsRunUsesTheNewMark()
    {
        const int jonah = 32;
        string projectId = _sample.ProjectId;
        var runner = new CheckRunner(
            _sample.Client,
            new InventoryDataProvider(_sample.Client, _sample.LocalProjects)
        );
        int resultsUnderTheStoredRules = RunQuotations(runner, projectId, jonah).Count;

        // Once ” no longer closes a quote, every quote Jonah opens with “ is left open
        QuotationRules rules = GetRules();
        SaveRules(WithFirstLevel(rules, rules.Levels[0] with { Close = "»" }));
        Assert.That(Project.Settings.Quotes.EndWithAlt, Is.EqualTo("»"), "the loaded project");
        // A Settings.xml change reaches the checks in the background; the next run comes after it
        Assert.That(
            SpinWait.SpinUntil(
                () => runner.CheckCache.GetCheck(s_quotationCheckId, projectId).SettingsChanged,
                TimeSpan.FromSeconds(10)
            ),
            Is.True
        );

        Assert.That(
            RunQuotations(runner, projectId, jonah).Count,
            Is.GreaterThan(resultsUnderTheStoredRules)
        );
    }
}
