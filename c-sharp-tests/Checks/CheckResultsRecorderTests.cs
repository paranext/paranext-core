using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider.Checks;
using Paratext.Checks;
using Paratext.Data;
using Paratext.Data.Checking;
using PtxUtils;
using SIL.Scripture;

namespace TestParanextDataProvider.Checks;

[TestFixture]
[ExcludeFromCodeCoverage]
internal class CheckResultsRecorderTests : PapiTestBase
{
    private const string ThinSpace = "\u2009";

    private static List<CheckRunResult> RunCheckOnVerse(string checkId, string verseText)
    {
        using var scrText = CreateDummyProject();
        scrText.PutText(1, 0, false, $"\\id GEN\n\\c 1\n\\p\n\\v 1 {verseText}\n", null);
        var dataSource = new ChecksDataSource(scrText);
        var check = CheckFactory.CreateCheck(checkId, dataSource);
        dataSource.GetText(1, 0, check.NeededFormat);
        var recorder = new CheckResultsRecorder(checkId, "TestProject");

        check.Run(1, dataSource, recorder);

        return recorder.CheckRunResults;
    }

    [Test]
    public void RecordError_CharactersCheckFindsASpaceLikeCharacter_ItemIsThatCharacter()
    {
        var results = RunCheckOnVerse(CheckType.Character.InternalValue, $"a{ThinSpace}b");

        Assert.That(results.Select(r => r.ItemText), Does.Contain(ThinSpace));
    }

    private static CheckRunResult RecordMessage(string message)
    {
        var recorder = new CheckResultsRecorder(CheckType.Punctuation.InternalValue, "TestProject");

        recorder.RecordError(
            new VerseRef(1, 1, 1),
            "",
            0,
            message,
            CheckType.Punctuation,
            new Enum<MessageId>("Punc_Invalid")
        );

        return recorder.CheckRunResults.Single();
    }

    [TestCase("_||_")]
    [TestCase("||")]
    [TestCase("|")]
    public void RecordError_ItemContainsVerticalBars_ItemKeepsThem(string item)
    {
        var result = RecordMessage($"Invalid or unknown punctuation: ||{item}||");

        Assert.That(result.ItemText, Is.EqualTo(item));
        Assert.That(
            result.MessageFormatString,
            Is.EqualTo($"Invalid or unknown punctuation: {item}")
        );
    }

    [TestCase(ThinSpace + ".")]
    [TestCase("." + ThinSpace)]
    [TestCase("\u00A0" + "." + "\u00A0")]
    public void RecordError_ItemStartsOrEndsWithASpaceLikeCharacter_ItemKeepsIt(string item)
    {
        var result = RecordMessage($"Invalid or unknown punctuation: ||{item}||");

        Assert.That(result.ItemText, Is.EqualTo(item));
    }

    [Test]
    public void RecordError_CharactersCheck_MessageReadsAsBefore()
    {
        var results = RunCheckOnVerse(CheckType.Character.InternalValue, $"a{ThinSpace}");

        Assert.That(
            results.Select(r => r.MessageFormatString),
            Is.EqualTo(
                new[]
                {
                    "Invalid or unknown character: a",
                    $"Invalid or unknown whitespace or invisible character: U+2009 (Thin Space) {ThinSpace}",
                }
            )
        );
    }

    [Test]
    public void RecordError_MessageWithoutAnItemSpan_SplitsAtTheFirstColonAsBefore()
    {
        var results = RunCheckOnVerse(CheckType.ChapterVerse.InternalValue, "a \\v 3 b");

        var missing = results.First(r => r.CheckResultType == "CV_VerseNumMissing");
        Assert.That(missing.MessageFormatString, Is.EqualTo("Verse missing: 1:2"));
        Assert.That(missing.ItemText, Is.EqualTo("1:2"));
    }
}
