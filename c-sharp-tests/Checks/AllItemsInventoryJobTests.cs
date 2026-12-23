using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Paranext.DataProvider.Checks;
using Paranext.DataProvider.JsonUtils;
using Paratext.Checks;
using Paratext.Data.Checking;
using SIL.Scripture;

namespace TestParanextDataProvider.Checks;

/// <summary>One itemized inventory job for every item of an inventory.</summary>
[TestFixture]
[ExcludeFromCodeCoverage]
internal class AllItemsInventoryJobTests : PapiTestBase
{
    private const string Words = "Word";
    private static readonly string s_characters = CheckType.Character.InternalValue;
    private static readonly string s_punctuation = CheckType.Punctuation.InternalValue;
    private static readonly string s_markers = CheckType.Marker.InternalValue;

    private DummyScrText _scrText = null!;
    private string _projectId = null!;
    private InventoryDataProvider _provider = null!;

    [SetUp]
    public override async Task TestSetupAsync()
    {
        await base.TestSetupAsync();
        _scrText = CreateDummyProject();
        _scrText.UseStandardStylesheet();
        // The quotation inventories can't be created without these
        QuotationRulesTestHelper.SetValidQuotationRules(_scrText);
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

    private void PutGenesis(string usfmAfterId) =>
        _scrText.PutText(1, 0, false, $"\\id GEN\r\n{usfmAfterId}", null);

    private InputRange WholeBook(int bookNum) =>
        new(_projectId, new VerseRef(bookNum, 1, 0), new VerseRef(bookNum, 999, 999));

    private List<ItemizedInventoryItem> FindAllItems(
        string inventoryId,
        InventoryTextType textType = InventoryTextType.AllText
    ) =>
        _provider.RunJob(
            new()
            {
                SummarizedInventoryId = _provider
                    .BuildInventorySummary(inventoryId, [WholeBook(1)])
                    .SummarizedInventoryId,
                AllItems = true,
                TextType = textType,
            }
        );

    private const string UsfmWithANoteInsideAVerse =
        "\\c 1\r\n\\s No\r\n\\p\r\n\\v 1 On\\f + \\ft no\\f* on.\r\n";

    [Test]
    public void AllItemsJob_ReturnsEachOccurrenceOfEachItem()
    {
        PutGenesis(UsfmWithANoteInsideAVerse);

        var results = FindAllItems(Words);

        // Tokens: 0 chapter number, 1 heading, 2 paragraph, 3 verse number, 4 "On", 5 note,
        // 6 "no", 7 " on."
        Assert.That(
            results.Select(item =>
                (
                    item.Key,
                    item.Location.VerseRef.ToString(),
                    item.Location.Offset,
                    item.TextType,
                    item.TokenIndex
                )
            ),
            Is.EquivalentTo(
                new (string?, string, int?, InventoryTextType?, int?)[]
                {
                    ("No", "GEN 1:0", 16, InventoryTextType.NonVerseText, 1),
                    ("On", "GEN 1:1", 5, InventoryTextType.VerseText, 4),
                    ("no", "GEN 1:1", 16, InventoryTextType.NonVerseText, 6),
                    ("on", "GEN 1:1", 22, InventoryTextType.VerseText, 7),
                }
            )
        );
        Assert.That(
            results.Select(item => item.InventoryText),
            Is.EqualTo(results.Select(item => item.Key))
        );
    }

    [Test]
    public void AllItemsJob_ResultsAsJson_MatchTheTypeScriptType()
    {
        PutGenesis(UsfmWithANoteInsideAVerse);

        var note = FindAllItems(Words).Single(item => item.Key == "no");

        Assert.That(
            JsonSerializer.Serialize(note, SerializationOptions.CreateSerializationOptions()),
            Is.EqualTo(
                """{"location":{"verseRef":{"book":"GEN","chapterNum":1,"verseNum":1,"verse":"1","versificationStr":"English"},"offset":16},"inventoryText":"no","sourceText":"","key":"no","textType":"nonVerseText","tokenIndex":6,"tokenOffset":0,"tokenLength":2,"isParagraphStart":true}"""
            )
        );
    }

    [Test]
    public void AllItemsJob_TextType_ReturnsOnlyTheOccurrencesInThatText()
    {
        PutGenesis(UsfmWithANoteInsideAVerse);

        Assert.That(
            FindAllItems(Words, InventoryTextType.VerseText).Select(item => item.Key),
            Is.EquivalentTo(new[] { "On", "on" })
        );
        Assert.That(
            FindAllItems(Words, InventoryTextType.NonVerseText).Select(item => item.Key),
            Is.EquivalentTo(new[] { "No", "no" })
        );
    }

    // Only markers are Study Bible content: the words in a sidebar or an extended note aren't
    private const string UsfmWithStudyBibleContent =
        "\\c 1\r\n\\esb\r\n\\p Sidebar \\v 3 text.\r\n\\esbe\r\n\\p\r\n"
        + "\\v 1 Verse\\ef - \\fr 1:1 \\ft extended note\\ef* text\\ex - \\xo 1:1 \\xt Exo 1:1\\ex*.\r\n";

    [TestCase(InventoryTextType.AllText)]
    [TestCase(InventoryTextType.VerseText)]
    [TestCase(InventoryTextType.NonVerseText)]
    [TestCase(InventoryTextType.RegularContent)]
    [TestCase(InventoryTextType.StudyBibleContent)]
    public void AllItemsJob_StudyBibleContent_FindsWhatOneJobPerItemFindsInEachTextType(
        InventoryTextType textType
    )
    {
        PutGenesis(UsfmWithStudyBibleContent);
        var summary = _provider.BuildInventorySummary(s_markers, [WholeBook(1)]);
        string summaryId = summary.SummarizedInventoryId;

        var oneByOne =
            from key in summary
                .InventoryCountLists.SelectMany(list => list.Items)
                .Select(item => item.Key)
                .Distinct()
            from item in _provider.RunJob(
                new()
                {
                    SummarizedInventoryId = summaryId,
                    Key = key,
                    TextType = textType,
                }
            )
            select $"{key} | {item.Location.VerseRef} | {item.Location.Offset}";
        var allAtOnce = _provider.RunJob(
            new()
            {
                SummarizedInventoryId = summaryId,
                AllItems = true,
                TextType = textType,
            }
        );

        Assert.That(
            allAtOnce.Select(item =>
                $"{item.Key} | {item.Location.VerseRef} | {item.Location.Offset}"
            ),
            Is.EquivalentTo(oneByOne)
        );
        if (textType is not (InventoryTextType.AllText or InventoryTextType.RegularContent))
            Assert.That(allAtOnce.Select(item => item.TextType), Has.All.EqualTo(textType));
    }

    [Test]
    public void AllItemsJob_StudyBibleContent_IsTheMarkersOfSidebarsAndExtendedNotes()
    {
        PutGenesis(UsfmWithStudyBibleContent);

        Assert.That(
            FindAllItems(s_markers)
                .Where(item => item.TextType == InventoryTextType.StudyBibleContent)
                .Select(item => item.Key),
            Is.EquivalentTo(new[] { "esb", "p", "v", "esbe", "ef", "ef*", "ex", "ex*" })
        );
    }

    // Both have verse number -1 in their VerseRef, which the range filter compares as verse 0
    [TestCase("“28")]
    [TestCase("1000")]
    public void AllItemsJob_UnreadableVerseNumber_CompletesAndKeepsWhatFollows(string verseNumber)
    {
        PutGenesis($"\\c 1\r\n\\p\r\n\\v 1 abc\r\n\\v {verseNumber} bcd\r\n\\v 29 cde\r\n");

        Assert.That(
            FindAllItems(Words).Select(item => item.Key),
            Is.EquivalentTo(new[] { "abc", "bcd", "cde" })
        );
    }

    [Test]
    public void ItemJob_EmptyKey_FindsNothingAndReportsTheError()
    {
        PutGenesis(UsfmWithANoteInsideAVerse);
        var summary = _provider.BuildInventorySummary(Words, [WholeBook(1)]);

        var (report, results) = _provider.RunJobToAnyEnd(
            new() { SummarizedInventoryId = summary.SummarizedInventoryId, Key = "" }
        );

        Assert.That(report.Status, Is.EqualTo(ItemizedInventoryJobStatus.Errored));
        Assert.That(results, Is.Empty);
    }

    [Test]
    public void AllItemsJob_GivenAKey_IsRefused()
    {
        PutGenesis(UsfmWithANoteInsideAVerse);
        var summary = _provider.BuildInventorySummary(Words, [WholeBook(1)]);

        Assert.That(
            () =>
                _provider.BeginItemizedInventoryJob(
                    new()
                    {
                        SummarizedInventoryId = summary.SummarizedInventoryId,
                        Key = "On",
                        AllItems = true,
                    }
                ),
            Throws.ArgumentException.With.Message.Contains("takes no key")
        );
    }

    #region The same occurrences as one job per item

    private const string GenesisUsfm =
        "\\h Genesis\r\n\\mt The Title\r\n\\ip An intro: “quoted” (aside).\r\n"
        + "\\c 1\r\n\\s A heading\r\n\\p\r\n\\v 1 In the the beginning,\\f + \\fr 1:1 \\ft a note note.\\f* it was. and\r\n"
        + "\\p\r\n\\v 2 He said], “go \\nd now\\nd*! wHat (is\r\n\\q it?\r\n\\q ‘that’ (is) it\r\n"
        + "\\c 2\r\n\\q\r\n\\v 1 still going.” then [he went\r\n\\p\r\n\\v 2 “And again again\r\n"
        + "\\c 3\r\n\\p\r\n\\v 1-2 “it goes on) and Mcdonald\\x - \\xo 3:1 \\xt Exo 1:1\\x* on.”\r\n\\p\r\n\\v 3 the [end\r\n";

    private const string ExodusUsfm =
        "\\c 1\r\n\\p\r\n\\v 1 These are are names. the\r\n\\c 2\r\n\\p\r\n\\v 1 the man, (a Levite) went. so\r\n";

    private static readonly (
        string Name,
        (int Book, int Chapter, int Verse)[][] Ranges
    )[] s_ranges =
    [
        (
            "one whole book",
            [
                [(1, 1, 0), (1, 999, 999)],
            ]
        ),
        (
            "one chapter",
            [
                [(1, 2, 0), (1, 2, 999)],
            ]
        ),
        (
            "part of a chapter",
            [
                [(1, 1, 2), (1, 1, 2)],
            ]
        ),
        (
            "a chapter and the next",
            [
                [(1, 1, 2), (1, 2, 1)],
            ]
        ),
        (
            "two books",
            [
                [(1, 1, 0), (1, 999, 999)],
                [(2, 1, 0), (2, 999, 999)],
            ]
        ),
        (
            "one chapter of each of two books",
            [
                [(1, 1, 0), (1, 1, 999)],
                [(2, 2, 0), (2, 2, 999)],
            ]
        ),
        (
            "two chapters of one book",
            [
                [(1, 1, 0), (1, 1, 999)],
                [(1, 3, 0), (1, 3, 999)],
            ]
        ),
    ];

    private static IEnumerable<TestCaseData> EveryInventoryViewAndRange =>
        from inventoryId in InventoryFactory.GetAvailableInventoryIds()
        from showAdvanced in new[] { false, true }
        from range in s_ranges
        select new TestCaseData(inventoryId, showAdvanced, range.Ranges).SetArgDisplayNames(
            inventoryId,
            showAdvanced ? "advanced views" : "simple views",
            range.Name
        );

    /// <summary>Turns on or off every setting that changes what an inventory's items are.</summary>
    private void SetAdvancedViews(bool show)
    {
        var dataSource = new ChecksDataSource(_scrText)
        {
            MarkerShowCombinations = show,
            CharacterShowCombinations = show,
            ShowCombinations = show,
            ShowSentenceFinalAdvanced = show,
        };
        dataSource.Save();
    }

    [TestCaseSource(nameof(EveryInventoryViewAndRange))]
    public void AllItemsJob_FindsWhatOneJobPerItemFinds(
        string inventoryId,
        bool showAdvanced,
        (int Book, int Chapter, int Verse)[][] ranges
    )
    {
        SetAdvancedViews(showAdvanced);
        PutGenesis(GenesisUsfm);
        _scrText.PutText(2, 0, false, $"\\id EXO\r\n{ExodusUsfm}", null);
        var summary = _provider.BuildInventorySummary(
            inventoryId,
            [
                .. ranges.Select(range => new InputRange(
                    _projectId,
                    new VerseRef(range[0].Book, range[0].Chapter, range[0].Verse),
                    new VerseRef(range[1].Book, range[1].Chapter, range[1].Verse)
                )),
            ]
        );
        string summaryId = summary.SummarizedInventoryId;

        var oneByOne =
            from key in summary
                .InventoryCountLists.SelectMany(list => list.Items)
                .Select(item => item.Key)
                .Distinct()
            from item in _provider.RunJob(new() { SummarizedInventoryId = summaryId, Key = key })
            select $"{key} | {item.Location.VerseRef} | {item.Location.Offset}";
        var allAtOnce =
            from item in _provider.RunJob(
                new() { SummarizedInventoryId = summaryId, AllItems = true }
            )
            select $"{item.Key} | {item.Location.VerseRef} | {item.Location.Offset}";

        Assert.That(allAtOnce, Is.EquivalentTo(oneByOne));
    }

    [Test]
    public void GenesisUsfm_HasItemsForEveryInventory()
    {
        PutGenesis(GenesisUsfm);

        Assert.Multiple(() =>
        {
            foreach (string inventoryId in InventoryFactory.GetAvailableInventoryIds())
                Assert.That(FindAllItems(inventoryId), Is.Not.Empty, inventoryId);
        });
    }

    /// <summary>
    /// With this option on, the Quotation inventory also lists the marks around each problem. Asked
    /// for one mark, Paratext lists only those around a problem with that same mark.
    /// </summary>
    [Test]
    public void AllItemsJob_MarksAroundQuotationProblems_ReturnsAllThatTheSummaryCounts()
    {
        _scrText.Settings.SetSetting("VerboseQuotes", "Yes");
        PutGenesis(
            "\\c 1\r\n\\p\r\n\\v 1 “one” “two”\r\n\\p\r\n\\v 2 three”\r\n\\p\r\n\\v 3 “four” “five”\r\n"
        );
        var summary = _provider.BuildInventorySummary(
            CheckType.Quotation.InternalValue,
            [WholeBook(1)]
        );
        int CountFromItemJob(string key) =>
            _provider
                .RunJob(new() { SummarizedInventoryId = summary.SummarizedInventoryId, Key = key })
                .Count;

        var occurrences = _provider.RunJob(
            new() { SummarizedInventoryId = summary.SummarizedInventoryId, AllItems = true }
        );

        Assert.Multiple(() =>
        {
            // The unmatched mark in verse 2 counts twice: as a mark, and as a problem
            Assert.That(
                occurrences.CountBy(item => item.Key!),
                Is.EquivalentTo(new Dictionary<string, int> { ["“"] = 4, ["”"] = 6 })
            );
            Assert.That(
                summary.InventoryCountLists.Single().Items.Select(item => (item.Key, item.Count)),
                Is.EquivalentTo(new[] { ("“", 4), ("”", 6) })
            );
            Assert.That(CountFromItemJob("”"), Is.EqualTo(6));
            Assert.That(CountFromItemJob("“"), Is.Zero);
        });
    }

    #endregion

    #region Placing occurrences in the text

    [TestCase("\\v 3 first\r\n\\v 2 second\r\n\\v 3 third\r\n", TestName = "Repeated verse number")]
    [TestCase(
        "\\v 1 \\fig first second|src=\"a.jpg\" size=\"col\" ref=\"third\"\\fig*\r\n",
        TestName = "Picture with a reference"
    )]
    public void AllItemsJob_WordsThatShareALocation_AreOrderedByTokenIndexThenOffset(string verses)
    {
        PutGenesis($"\\c 1\r\n\\p\r\n{verses}");

        var results = FindAllItems(Words)
            .OrderBy(item => item.TokenIndex)
            .ThenBy(item => item.Location.Offset)
            .ToList();

        Assert.That(
            results.Select(item => item.Key),
            Is.EqualTo(new[] { "first", "second", "third" })
        );
        Assert.That(results[2].Location, Is.EqualTo(results[0].Location));
        Assert.That(results[2].TokenIndex, Is.GreaterThan(results[0].TokenIndex!.Value));
    }

    [Test]
    public void AllItemsJob_TokenOffsetAndLength_GiveTheTextBetweenWords()
    {
        PutGenesis("\\c 1\r\n\\p\r\n\\v 1 One, “two\\nd three\\nd*  four.\r\n");

        var results = FindAllItems(Words).Concat(FindAllItems(s_punctuation));

        // Tokens: 3 "One, “two", 4 "three", 5 "  four. "
        Assert.That(
            results.Select(item => (item.Key, item.TokenIndex, item.TokenOffset, item.TokenLength)),
            Is.EquivalentTo(
                new (string?, int?, int?, int?)[]
                {
                    ("One", 3, 0, 9),
                    (",_", 3, 3, 9),
                    ("_“", 3, 5, 9),
                    ("two", 3, 6, 9),
                    ("three", 4, 0, 5),
                    ("four", 5, 1, 7),
                    ("._", 5, 5, 7),
                }
            )
        );
    }

    // The words in the token marked with * are the ones expected to start a paragraph
    [TestCase("\\p one two\r\n", "one* two*", TestName = "Every word in the first token")]
    [TestCase("\\p\r\n\\v 1 one\r\n\\v 2 two\r\n", "one* two", TestName = "After a verse number")]
    [TestCase("\\p\r\n\\v 1a one\r\n", "one*", TestName = "After a verse number with a letter")]
    [TestCase(
        "\\p “\\nd one\\nd* two\r\n",
        "one* two",
        TestName = "After an opening quotation mark"
    )]
    [TestCase("\\p 12 men went\r\n", "12* men* went*", TestName = "A number first in the token")]
    [TestCase(
        "\\p 12 \\nd one\\nd* two\r\n",
        "12* one two",
        TestName = "After a token with only a number"
    )]
    [TestCase(
        "\\s one\r\n\\p\r\n\\v 1 two\r\n\\q three\r\n",
        "one* two* three*",
        TestName = "A heading, a paragraph and a poetry line"
    )]
    [TestCase(
        "\\p one\\f + \\fr 1:1 \\ft two \\fq three\\f* four\r\n",
        "one* 1 1 two* three four",
        TestName = "A footnote with its reference"
    )]
    [TestCase(
        "\\p one\\x - \\xo 1:1 \\xt Exo 2\\x* two\r\n",
        "one* 1 1 Exo* 2* two",
        TestName = "A cross reference with its reference"
    )]
    [TestCase(
        "\\p \\f + \\ft note text\\f* Word \\nd after\\nd*\r\n",
        "note* text* Word* after",
        TestName = "A note at the start of a paragraph"
    )]
    [TestCase(
        "\\p one\\f + \\ft two\\f*\\x - \\xt three\\x* four\r\n",
        "one* two* three* four",
        TestName = "A note straight after another"
    )]
    [TestCase(
        "\\p \\f + \\ft 1\\f*one\r\n\\p two\r\n",
        "1* one* two*",
        TestName = "A note with only a number"
    )]
    [TestCase(
        "\\p \\fig A caption|src=\"a.jpg\" size=\"col\" ref=\"1.18\"\\fig* Word two\r\n",
        "A* caption* 1 18 Word* two*",
        TestName = "A figure at the start of a paragraph"
    )]
    [TestCase(
        "\\p one \\nd two\\nd*\\fig A caption|src=\"a.jpg\" size=\"col\" ref=\"1.18\"\\fig* three\r\n",
        "one* two A* caption* 1 18 three",
        TestName = "A figure inside a paragraph, after a character style"
    )]
    [TestCase(
        "\\p \\fig One|src=\"a.jpg\" size=\"col\" ref=\"1.18\"\\fig*\\fig Two|src=\"a.jpg\" size=\"col\" ref=\"1.18\"\\fig* Word\r\n",
        "One* 1 18 Two* 1 18 Word*",
        TestName = "A figure straight after another"
    )]
    [TestCase(
        "\\p \\fig “…”|src=\"a.jpg\" size=\"col\" ref=\"1.18\"\\fig* Word\r\n",
        "1 18 Word*",
        TestName = "A figure with no word in its caption"
    )]
    [TestCase(
        "\\p one\\f + \\fig Two|src=\"a.jpg\" size=\"col\" ref=\"1.18\"\\fig*\\ft three\\f* four\r\n",
        "one* Two* 1 18 three* four",
        TestName = "A figure inside a note"
    )]
    public void AllItemsJob_IsParagraphStart_MarksTheFirstTokenWithALetterMarkOrDigit(
        string usfm,
        string expected
    )
    {
        PutGenesis($"\\c 1\r\n{usfm}");

        var words = FindAllItems(Words)
            .OrderBy(item => item.TokenIndex)
            .ThenBy(item => item.TokenOffset)
            .Select(item => item.Key + (item.IsParagraphStart == true ? "*" : ""));

        Assert.That(string.Join(" ", words), Is.EqualTo(expected));
    }

    [Test]
    public void AllItemsJob_OccurrencesOutsideTextTokens_HaveNoTokenDetails()
    {
        PutGenesis(UsfmWithANoteInsideAVerse);

        var results = FindAllItems(CheckType.Marker.InternalValue);

        Assert.That(results, Is.Not.Empty);
        Assert.That(
            results.Select(item =>
                (item.TokenIndex, item.TokenOffset, item.TokenLength, item.IsParagraphStart)
            ),
            Is.All.EqualTo(((int?)null, (int?)null, (int?)null, (bool?)null))
        );
    }

    [Test]
    public void AllItemsJob_EveryCharacterAndPunctuationUseIsInOneWordOrBetweenWords()
    {
        PutGenesis(GenesisUsfm + "\\v 3 the end’s end, again\r\n");
        var words = FindAllItems(Words);

        Assert.Multiple(() =>
        {
            foreach (var use in FindAllItems(s_characters).Concat(FindAllItems(s_punctuation)))
            {
                int wordsAround = words.Count(word =>
                    word.TokenIndex == use.TokenIndex
                    && word.Location.Offset <= use.Location.Offset
                    && use.Location.Offset < word.Location.Offset + word.InventoryText.Length
                );
                bool canBeBetweenWords = char.IsPunctuation(use.InventoryText[0]);
                Assert.That(
                    wordsAround,
                    canBeBetweenWords ? Is.AtMost(1) : Is.EqualTo(1),
                    $"\"{use.Key}\" at {use.Location.VerseRef}, offset {use.Location.Offset}"
                );
            }
        });
    }

    #endregion

    #region Streaming

    /// <summary>
    /// Puts a text with more characters than may wait at once: one "a", and the rest all "z".
    /// </summary>
    private int PutMoreResultsThanMayWait(int count = 3 * InventoryWorker.MaxResultsWaiting)
    {
        PutGenesis($"\\c 1\r\n\\p\r\n\\v 1 a\r\n\\v 2 {new string('z', count - 1)}\r\n");
        return count;
    }

    private string BeginAllCharactersJob(out string summaryId)
    {
        summaryId = _provider
            .BuildInventorySummary(s_characters, [WholeBook(1)])
            .SummarizedInventoryId;
        return _provider.BeginItemizedInventoryJob(
            new() { SummarizedInventoryId = summaryId, AllItems = true }
        );
    }

    private void WaitUntilResultsFillUp(string jobId) =>
        Assert.That(
            () => _provider.RetrieveItemizedInventoryJobUpdate(jobId, 0).TotalResultsCount,
            Is.GreaterThanOrEqualTo(InventoryWorker.MaxResultsWaiting).After(30_000, 5)
        );

    [Test]
    public void AllItemsJob_NobodyRetrievesResults_WaitsInsteadOfPilingThemUp()
    {
        int count = PutMoreResultsThanMayWait();
        string jobId = BeginAllCharactersJob(out _);

        WaitUntilResultsFillUp(jobId);
        Thread.Sleep(200);
        var waiting = _provider.RetrieveItemizedInventoryJobUpdate(jobId, 0);

        Assert.That(waiting.Status, Is.EqualTo(ItemizedInventoryJobStatus.Running));
        Assert.That(waiting.TotalResultsCount, Is.LessThan(2 * InventoryWorker.MaxResultsWaiting));

        int retrieved = 0;
        Assert.That(
            () =>
                retrieved +=
                    _provider.RetrieveItemizedInventoryJobUpdate(jobId, 10_000).NextResults?.Count
                    ?? 0,
            Is.EqualTo(count).After(30_000, 1)
        );
        Assert.That(
            () => _provider.RetrieveItemizedInventoryJobUpdate(jobId, 0).Status,
            Is.EqualTo(ItemizedInventoryJobStatus.Completed).After(5_000, 5)
        );
    }

    [TestCase(InventoryTextType.AllText, 999, 1, 25, TestName = "Progress in all of a book")]
    [TestCase(
        InventoryTextType.VerseText,
        999,
        1,
        50,
        TestName = "Progress in half of a book, by text type"
    )]
    [TestCase(
        InventoryTextType.AllText,
        1,
        1,
        50,
        TestName = "Progress in half of a book, by range"
    )]
    [TestCase(
        InventoryTextType.AllText,
        999,
        2,
        12,
        TestName = "Progress in the first of two books"
    )]
    public void AllItemsJob_PercentComplete_IsTheShareOfWhatTheJobReturns(
        InventoryTextType textType,
        int lastVerse,
        int bookCount,
        int expected
    )
    {
        // The job waits when it has returned half of verse 1
        string characters = new('z', 2 * InventoryWorker.MaxResultsWaiting);
        string usfm =
            $"\\c 1\r\n\\p\r\n\\v 1 {characters}\r\n\\v 2 \\f + \\ft {characters}\\f*\r\n";
        PutGenesis(usfm);
        _scrText.PutText(2, 0, false, $"\\id EXO\r\n{usfm}", null);
        var summary = _provider.BuildInventorySummary(
            s_characters,
            [
                .. Enumerable
                    .Range(1, bookCount)
                    .Select(bookNum => new InputRange(
                        _projectId,
                        new VerseRef(bookNum, 1, 0),
                        new VerseRef(bookNum, 1, lastVerse)
                    )),
            ]
        );
        string jobId = _provider.BeginItemizedInventoryJob(
            new()
            {
                SummarizedInventoryId = summary.SummarizedInventoryId,
                AllItems = true,
                TextType = textType,
            }
        );

        WaitUntilResultsFillUp(jobId);

        Assert.That(
            () => _provider.RetrieveItemizedInventoryJobUpdate(jobId, 0).PercentComplete,
            Is.EqualTo(expected).After(5_000, 5)
        );
        _provider.AbandonItemizedInventoryJob(jobId);
    }

    [Test]
    public void AllItemsJob_WaitingForTheCaller_LetsAnotherJobOnTheSummaryRun()
    {
        PutMoreResultsThanMayWait();
        string waitingJobId = BeginAllCharactersJob(out string summaryId);
        WaitUntilResultsFillUp(waitingJobId);

        var occurrences = _provider.RunJob(new() { SummarizedInventoryId = summaryId, Key = "a" });

        Assert.That(occurrences, Has.Count.EqualTo(1));
        _provider.AbandonItemizedInventoryJob(waitingJobId);
    }

    [TestCase(3 * InventoryWorker.MaxResultsWaiting)]
    [TestCase(InventoryWorker.MaxResultsWaiting + 100, Description = "Nearly finished")]
    public async Task StopItemizedInventoryJob_AllItemsJobWaitingForTheCaller_Stops(int count)
    {
        await _provider.RegisterDataProviderAsync();
        PutMoreResultsThanMayWait(count);
        string jobId = BeginAllCharactersJob(out _);
        WaitUntilResultsFillUp(jobId);

        bool? stopped = await Client.SendRequestAsync<bool>(
            "object:platformScripture.inventoryDataProvider-data.stopItemizedInventoryJob",
            [jobId, 5_000]
        );

        Assert.That(stopped, Is.True);
        Assert.That(
            _provider.RetrieveItemizedInventoryJobUpdate(jobId, 0).Status,
            Is.EqualTo(ItemizedInventoryJobStatus.Stopped)
        );
    }

    [Test]
    public void DiscardInventorySummary_AllItemsJobWaitingForTheCaller_Stops()
    {
        PutMoreResultsThanMayWait();
        string jobId = BeginAllCharactersJob(out string summaryId);
        WaitUntilResultsFillUp(jobId);

        _provider.DiscardInventorySummary(summaryId);

        Assert.That(
            () => _provider.RetrieveItemizedInventoryJobUpdate(jobId, 0).Status,
            Is.EqualTo(ItemizedInventoryJobStatus.Stopped).After(5_000, 5)
        );
    }

    [Test]
    public void DiscardInventorySummary_LeavesJobsOnOtherSummariesRunning()
    {
        int count = PutMoreResultsThanMayWait();
        string jobId = BeginAllCharactersJob(out _);
        BeginAllCharactersJob(out string otherSummaryId);
        WaitUntilResultsFillUp(jobId);

        _provider.DiscardInventorySummary(otherSummaryId);

        int retrieved = 0;
        Assert.That(
            () =>
                retrieved +=
                    _provider.RetrieveItemizedInventoryJobUpdate(jobId, 10_000).NextResults?.Count
                    ?? 0,
            Is.EqualTo(count).After(30_000, 1)
        );
    }

    #endregion
}
