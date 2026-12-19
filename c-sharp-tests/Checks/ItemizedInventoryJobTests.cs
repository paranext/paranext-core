using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Paranext.DataProvider.Checks;
using Paranext.DataProvider.JsonUtils;
using Paratext.Checks;
using Paratext.Data.Checking;
using SIL.Scripture;

namespace TestParanextDataProvider.Checks;

/// <summary>
/// Itemized inventory jobs, run through the inventory data provider the way a caller runs them:
/// build a summary, begin a job on it, and retrieve the results in batches until it ends.
/// </summary>
[TestFixture]
[ExcludeFromCodeCoverage]
internal class ItemizedInventoryJobTests : PapiTestBase
{
    private static readonly string s_characters = CheckType.Character.InternalValue;
    private static readonly string s_punctuation = CheckType.Punctuation.InternalValue;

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

    #region Helpers

    private void PutGenesis(string usfmAfterId) =>
        _scrText.PutText(1, 0, false, $"\\id GEN\r\n{usfmAfterId}", null);

    private InputRange WholeBook(int bookNum) =>
        new(
            _projectId,
            new VerseRef(bookNum, 1, 0),
            new VerseRef(
                bookNum,
                InputRange.MAX_CHAPTER_OR_VERSE_NUM,
                InputRange.MAX_CHAPTER_OR_VERSE_NUM
            )
        );

    private void SetVerseAndNonVerseSeparately(string inventoryId)
    {
        var inventory = InventoryFactory.CreateInventory(
            inventoryId,
            new ChecksDataSource(_scrText)
        );
        inventory.SetVerseAndNonVerseSeparately = true;
        inventory.Save();
    }

    private SummarizedInventory SummarizeGenesis(string inventoryId) =>
        _provider.BuildInventorySummary(inventoryId, [WholeBook(1)]);

    #endregion

    #region Text type

    private const string UsfmWithThreeKindsOfText =
        "\\c 1\r\n\\s z heading\r\n\\p\r\n\\v 1 z verse\\f + \\ft z note\\f* z.\r\n";

    [TestCase(InventoryTextType.AllText, 4)]
    [TestCase(InventoryTextType.VerseText, 2)]
    [TestCase(InventoryTextType.NonVerseText, 2)]
    [TestCase(InventoryTextType.RegularContent, 4)]
    [TestCase(InventoryTextType.StudyBibleContent, 0)]
    public void ItemJob_TextType_ReturnsOnlyTheOccurrencesInThatText(
        InventoryTextType textType,
        int expectedCount
    )
    {
        PutGenesis(UsfmWithThreeKindsOfText);
        var summary = SummarizeGenesis(s_characters);

        var results = _provider.RunJob(
            new()
            {
                SummarizedInventoryId = summary.SummarizedInventoryId,
                Key = "z",
                TextType = textType,
            }
        );

        Assert.That(results, Has.Count.EqualTo(expectedCount));
    }

    [Test]
    public void ItemJob_TextType_CountsMatchTheSeparateVerseAndNonVerseLists()
    {
        PutGenesis(
            "\\mt Title, one.\r\n\\ip Intro: some “text”.\r\n\\c 1\r\n\\s Heading, two!\r\n\\p\r\n"
                + "\\v 1 Verse one,\\f + \\fr 1:1 \\ft A note, “here”.\\f* and \\nd more\\nd*.”\r\n"
                + "\\v 2 Verse two\\x - \\xo 1:2 \\xt Exo 1:1.\\x*! The (end).\r\n"
        );

        Assert.Multiple(() =>
        {
            foreach (string inventoryId in new[] { s_characters, s_punctuation })
            {
                SetVerseAndNonVerseSeparately(inventoryId);
                var summary = SummarizeGenesis(inventoryId);
                Assert.That(
                    summary.InventoryCountLists.Select(list => list.TextType),
                    Is.EqualTo(
                        new[] { InventoryTextType.VerseText, InventoryTextType.NonVerseText }
                    )
                );
                foreach (var list in summary.InventoryCountLists)
                {
                    Assert.That(list.Items, Is.Not.Empty);
                    foreach (var item in list.Items)
                    {
                        var results = _provider.RunJob(
                            new()
                            {
                                SummarizedInventoryId = summary.SummarizedInventoryId,
                                Key = item.Key,
                                TextType = list.TextType,
                            }
                        );
                        Assert.That(
                            results,
                            Has.Count.EqualTo(item.Count),
                            $"{inventoryId} {list.TextType} \"{item.Key}\""
                        );
                    }
                }
            }
        });
    }

    [Test]
    public void ItemJob_RequestWithOnlyAnItem_AnswersWithTheSameJsonAsEver()
    {
        PutGenesis(UsfmWithThreeKindsOfText);
        var summary = SummarizeGenesis(s_characters);
        var options = SerializationOptions.CreateSerializationOptions();
        var scope = JsonSerializer.Deserialize<ItemizedInventoryJobScope>(
            $$"""{"summarizedInventoryId":"{{summary.SummarizedInventoryId}}","key":"z"}""",
            options
        )!;

        var results = _provider.RunJob(scope);

        Assert.That(results, Has.Count.EqualTo(4));
        Assert.That(
            JsonSerializer.Serialize(results[0], options),
            Is.EqualTo(
                """{"location":{"verseRef":{"book":"GEN","chapterNum":1,"verseNum":0,"verse":"0","versificationStr":"English"},"offset":16},"inventoryText":"z","sourceText":"\\\\z\\\\ heading "}"""
            )
        );
    }

    #endregion
}
