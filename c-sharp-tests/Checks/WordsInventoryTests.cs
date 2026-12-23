using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider.Checks;
using Paratext.Checks;
using Paratext.Data.Checking;
using SIL.Scripture;

namespace TestParanextDataProvider.Checks;

/// <summary>The words inventory, through the inventory data provider.</summary>
[TestFixture]
[ExcludeFromCodeCoverage]
internal class WordsInventoryTests : PapiTestBase
{
    private const string WordsInventoryId = "Word";

    private DummyScrText _scrText = null!;
    private string _projectId = null!;
    private InventoryDataProvider _provider = null!;

    [SetUp]
    public override async Task TestSetupAsync()
    {
        await base.TestSetupAsync();
        _scrText = CreateDummyProject();
        _scrText.UseStandardStylesheet();
        var details = CreateProjectDetails(_scrText);
        ParatextProjects.FakeAddProject(details, _scrText);
        _projectId = details.Metadata.Id;
        _provider = new InventoryDataProvider(Client, ParatextProjects);
    }

    [TearDown]
    public void TestTearDownScrText()
    {
        _scrText?.Dispose();
    }

    private SummarizedInventory SummarizeGenesis1(string inventoryId) =>
        _provider.BuildInventorySummary(
            inventoryId,
            [
                new InputRange(
                    _projectId,
                    new VerseRef(1, 1, 0),
                    new VerseRef(1, 1, InputRange.MAX_CHAPTER_OR_VERSE_NUM)
                ),
            ]
        );

    [Test]
    public void BuildInventorySummary_CountsEachWordAsWritten()
    {
        _scrText.PutText(
            1,
            0,
            false,
            "\\id GEN\r\n\\c 1\r\n\\s The heading\r\n\\p\r\n"
                + "\\v 1 The men, “the men”\\f + \\ft the note\\f* went.\r\n",
            null
        );

        var summary = SummarizeGenesis1(WordsInventoryId);

        Assert.That(
            summary.InventoryCountLists.Single().Items.Select(item => (item.Key, item.Count)),
            Is.EquivalentTo(
                new[]
                {
                    ("The", 2),
                    ("heading", 1),
                    ("men", 2),
                    ("the", 2),
                    ("note", 1),
                    ("went", 1),
                }
            )
        );
    }

    [Test]
    public void ItemJob_EveryRepeatedWordFallsOnAWordAtTheSamePlace()
    {
        _scrText.PutText(
            1,
            0,
            false,
            "\\id GEN\r\n\\c 1\r\n\\p\r\n\\v 1 The the men men went.\r\n"
                + "\\v 2 They\\f + \\ft note note\\f* came \\nd came\\nd* home.\r\n",
            null
        );

        var repeatedWords = AllPlaces(CheckType.RepeatedWord.InternalValue);
        var words = AllPlaces(WordsInventoryId);

        Assert.That(repeatedWords, Is.Not.Empty);
        Assert.That(repeatedWords, Is.SubsetOf(words));
    }

    /// <summary>Every occurrence of every item in Genesis 1, found with one job per item.</summary>
    private List<(string Key, VerseRef Verse, int? Offset)> AllPlaces(string inventoryId)
    {
        var summary = SummarizeGenesis1(inventoryId);
        return
        [
            .. from item in summary.InventoryCountLists.Single().Items
            from occurrence in _provider.RunJob(
                new() { SummarizedInventoryId = summary.SummarizedInventoryId, Key = item.Key }
            )
            select (item.Key, occurrence.Location.VerseRef, occurrence.Location.Offset),
        ];
    }

    [Test]
    public void CreateCheck_IsNotARunnableCheck()
    {
        Assert.That(
            () => CheckFactory.CreateCheck(WordsInventoryId, new ChecksDataSource(_scrText)),
            Throws.ArgumentException
        );
    }
}
