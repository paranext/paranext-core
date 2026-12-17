using System.Diagnostics;
using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider.Checks;
using Paratext.Data.Checking;
using SIL.Scripture;

namespace TestParanextDataProvider.Checks;

[ExcludeFromCodeCoverage]
internal class InventoryJobTests : PapiTestBase
{
    private DummyScrText _scrText = null!;
    private string _projectId = null!;
    private InventoryDataProvider _inventoryDataProvider = null!;

    [SetUp]
    public override async Task TestSetupAsync()
    {
        await base.TestSetupAsync();
        _scrText = CreateDummyProject();
        var details = CreateProjectDetails(_scrText);
        ParatextProjects.FakeAddProject(details, _scrText);
        _projectId = details.Metadata.Id;
        _inventoryDataProvider = new InventoryDataProvider(Client, ParatextProjects);
    }

    [TearDown]
    public void TestTearDownScrText()
    {
        _scrText?.Dispose();
    }

    private InputRange GenesisRange =>
        new(
            _projectId,
            new VerseRef(1, 1, 0),
            new VerseRef(
                1,
                InputRange.MAX_CHAPTER_OR_VERSE_NUM,
                InputRange.MAX_CHAPTER_OR_VERSE_NUM
            )
        );

    /// <summary>Runs one itemized job and polls it until it is no longer running.</summary>
    private ItemizedInventoryJobStatusReport RunJob(string summarizedInventoryId, string key)
    {
        var jobId = _inventoryDataProvider.BeginItemizedInventoryJob(
            new ItemizedInventoryJobScope
            {
                SummarizedInventoryId = summarizedInventoryId,
                Key = key,
            }
        );

        var stopwatch = Stopwatch.StartNew();
        while (stopwatch.Elapsed < TimeSpan.FromSeconds(30))
        {
            // Ask for no results, so the report that says the job ended can't be missing any
            var report = _inventoryDataProvider.RetrieveItemizedInventoryJobUpdate(jobId, 0);
            if (report.Status != ItemizedInventoryJobStatus.Running)
                return _inventoryDataProvider.RetrieveItemizedInventoryJobUpdate(jobId, 10_000);
            Thread.Sleep(20);
        }
        throw new TimeoutException($"Inventory job {jobId} did not finish within 30 seconds");
    }

    [TestCase("“28")]
    [TestCase("1000")]
    public void ItemizedJobs_UnreadableVerseNumber_CompleteAndMatchTheSummary(string verseNumber)
    {
        _scrText.PutText(
            1,
            0,
            false,
            $"\\id GEN\n\\c 1\n\\p\n\\v 1 abc\n\\v {verseNumber} bcd\n\\v 29 cde\n",
            null
        );

        AssertJobsCompleteAndMatchTheSummary(expectedCountOfB: 2);
    }

    // `\c “2` has chapter number -1, which compares as chapter 0 and is outside the range.
    // `\c 1000` has chapter number 1000, which is inside it.
    [TestCase("“2", 1)]
    [TestCase("1000", 2)]
    public void ItemizedJobs_UnreadableChapterNumber_CompleteAndMatchTheSummary(
        string chapterNumber,
        int expectedCountOfB
    )
    {
        _scrText.PutText(1, 0, false, "\\id GEN\n\\c 1\n\\p\n\\v 1 abc\n", null);
        // PutText refuses this text, but a book file edited outside Paratext can hold it
        using (
            var writer = _scrText.FileManager.OpenFileForWrite(_scrText.Settings.BookFileName(1))
        )
            writer.Write(
                $"\\id GEN\n\\c 1\n\\p\n\\v 1 abc\n\\c {chapterNumber}\n\\p\n\\v 1 bcd\n\\c 3\n\\p\n\\v 1 cde\n"
            );

        AssertJobsCompleteAndMatchTheSummary(expectedCountOfB);
    }

    private void AssertJobsCompleteAndMatchTheSummary(int expectedCountOfB)
    {
        var summary = _inventoryDataProvider.BuildInventorySummary(
            CheckType.Character.InternalValue,
            [GenesisRange]
        );

        var items = summary.InventoryCountLists.SelectMany(list => list.Items).ToList();
        Assert.That(items.Single(item => item.Key == "b").Count, Is.EqualTo(expectedCountOfB));
        Assert.Multiple(() =>
        {
            foreach (var item in items)
            {
                var report = RunJob(summary.SummarizedInventoryId, item.Key);
                Assert.That(
                    report.Status,
                    Is.EqualTo(ItemizedInventoryJobStatus.Completed),
                    $"{item.Key}: {report.Error}"
                );
                Assert.That(report.NextResults ?? [], Has.Count.EqualTo(item.Count), item.Key);
            }
        });
    }
}
