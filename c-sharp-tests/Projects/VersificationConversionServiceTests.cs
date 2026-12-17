using System.Diagnostics.CodeAnalysis;
using System.Linq;
using Paranext.DataProvider.Projects;
using Paratext.Data;
using SIL.Scripture;

namespace TestParanextDataProvider.Projects;

/// <summary>
/// Unit tests for <see cref="VersificationConversionService"/>: mainly
/// <see cref="VersificationConversionService.MapVerseRefBetweenProjects"/>, with the
/// standard-versification commands at the end.
/// Two dummy projects with different versifications are registered; the tests verify the
/// command resolves each project's versification, grounds the SOURCE frame in the source
/// project (ignoring any versification carried on the input ref), and delegates to libpalaso's
/// ChangeVersification / ChangeVersificationWithRanges. Assertions compare against a direct
/// libpalaso conversion so they verify our wiring, not libpalaso's mapping tables.
/// Unmapped-verse behavior (a verse returned unchanged rather than zeroed) is libpalaso's
/// <c>ChangeVersification</c> behavior; it is not unit-tested here because a robust assertion
/// requires .vrs table specifics — it is covered by integration/manual testing. Contract: an
/// unknown source frame (null sourceProjectId) returns the reference unchanged (see
/// <c>NullSource_ReturnsUnchanged</c>), but a NAMED project whose versification cannot be resolved
/// throws <see cref="VersificationConversionException"/> so the caller falls back to the raw
/// reference without caching a transient failure (see the *_Throws tests).
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class VersificationConversionServiceTests : PapiTestBase
{
    private ScrText _englishScrText = null!;
    private ScrText _orthodoxScrText = null!;
    private string _englishId = null!;
    private string _orthodoxId = null!;
    private VersificationConversionService _service = null!;

    [SetUp]
    public override async Task TestSetupAsync()
    {
        await base.TestSetupAsync();

        _englishScrText = CreateDummyProject();
        _englishScrText.Settings.Versification = new ScrVers(ScrVersType.English);
        var englishDetails = CreateProjectDetails(_englishScrText);
        ParatextProjects.FakeAddProject(englishDetails, _englishScrText);
        _englishId = englishDetails.Metadata.Id;

        _orthodoxScrText = CreateDummyProject();
        _orthodoxScrText.Settings.Versification = new ScrVers(ScrVersType.RussianOrthodox);
        var orthodoxDetails = CreateProjectDetails(_orthodoxScrText);
        ParatextProjects.FakeAddProject(orthodoxDetails, _orthodoxScrText);
        _orthodoxId = orthodoxDetails.Metadata.Id;

        _service = new VersificationConversionService(Client);
    }

    [TearDown]
    public void TearDown()
    {
        _englishScrText?.Dispose();
        _orthodoxScrText?.Dispose();
    }

    [Test]
    [Description("Same source and target project → reference is returned unchanged.")]
    public void SameProject_ReturnsUnchanged()
    {
        var input = new VerseRef("PSA 23:1", new ScrVers(ScrVersType.English));

        var result = _service.MapVerseRefBetweenProjects(input, _englishId, _englishId);

        Assert.That(result.BookNum, Is.EqualTo(input.BookNum));
        Assert.That(result.ChapterNum, Is.EqualTo(input.ChapterNum));
        Assert.That(result.VerseNum, Is.EqualTo(input.VerseNum));
        Assert.That(result.Versification, Is.EqualTo(_englishScrText.Settings.Versification));
    }

    [Test]
    [Description(
        "Source versification is grounded in the SOURCE PROJECT, not the input ref's own "
            + "versification. Input is tagged Orthodox but sourceProjectId is the English "
            + "project, so the result must equal an English→Orthodox conversion."
    )]
    public void GroundsSourceInProject_NotInRefVersification()
    {
        var englishVers = _englishScrText.Settings.Versification;
        var orthodoxVers = _orthodoxScrText.Settings.Versification;

        // Tag the input with the WRONG (target) versification on purpose.
        var input = new VerseRef("PSA 147:1", orthodoxVers);

        var expected = new VerseRef("PSA 147:1", englishVers);
        expected.ChangeVersification(orthodoxVers);

        var result = _service.MapVerseRefBetweenProjects(input, _englishId, _orthodoxId);

        Assert.That(result.Versification, Is.EqualTo(orthodoxVers));
        Assert.That(result.BBBCCCVVV, Is.EqualTo(expected.BBBCCCVVV));
    }

    [Test]
    [Description(
        "Null sourceProjectId means the source frame is unknown, so the reference is returned "
            + "unchanged rather than assumed English and converted."
    )]
    public void NullSource_ReturnsUnchanged()
    {
        var englishVers = new ScrVers(ScrVersType.English);

        var input = new VerseRef("PSA 147:1", englishVers);

        var result = _service.MapVerseRefBetweenProjects(input, null, _orthodoxId);

        // Not converted: versification and numbers are exactly the input's.
        Assert.That(result.Versification, Is.EqualTo(englishVers));
        Assert.That(result.BBBCCCVVV, Is.EqualTo(input.BBBCCCVVV));
    }

    [Test]
    [Description(
        "Unresolvable target project (not registered / not a Scripture project) → throws so the "
            + "caller falls back to the raw reference WITHOUT caching a transient failure. The thrown "
            + "exception carries the (known) source and (failing) target project ids."
    )]
    public void UnresolvableTarget_Throws()
    {
        var englishVers = _englishScrText.Settings.Versification;
        var input = new VerseRef("PSA 147:1", englishVers);

        var ex = Assert.Throws<VersificationConversionException>(
            () => _service.MapVerseRefBetweenProjects(input, _englishId, "not-a-real-project")
        );
        // Assert the structured payload (the reason the custom type exists), not just the type, so a
        // swapped source/target or wrong id is caught and this stays distinguishable from the
        // source-failure case.
        Assert.That(ex!.SourceProjectId, Is.EqualTo(_englishId));
        Assert.That(ex.TargetProjectId, Is.EqualTo("not-a-real-project"));
    }

    [Test]
    [Description(
        "Unresolvable source project → throws so the caller falls back to the raw reference "
            + "WITHOUT caching a transient failure. The thrown exception carries the (failing) source "
            + "and (known) target project ids."
    )]
    public void UnresolvableSource_Throws()
    {
        var orthodoxVers = _orthodoxScrText.Settings.Versification;
        var input = new VerseRef("PSA 147:1", orthodoxVers);

        var ex = Assert.Throws<VersificationConversionException>(
            () => _service.MapVerseRefBetweenProjects(input, "not-a-real-project", _orthodoxId)
        );
        Assert.That(ex!.SourceProjectId, Is.EqualTo("not-a-real-project"));
        Assert.That(ex.TargetProjectId, Is.EqualTo(_orthodoxId));
    }

    [Test]
    [Description(
        "HasMultiple/bridge ref: ChangeVersificationWithRanges branch is exercised. "
            + "Must not throw; result versification must equal the target."
    )]
    public void HasMultiple_BridgeRef_ConvertedWithRanges()
    {
        var englishVers = _englishScrText.Settings.Versification;
        var orthodoxVers = _orthodoxScrText.Settings.Versification;

        var input = new VerseRef("PSA", "14", "1-3", englishVers);
        Assert.That(input.HasMultiple, Is.True, "Premise: input must be a bridge ref");

        var result = _service.MapVerseRefBetweenProjects(input, _englishId, _orthodoxId);

        Assert.That(result.Versification, Is.EqualTo(orthodoxVers));
    }

    [Test]
    [Description(
        "Segmented ref ('1a'): segment letter is preserved after same-versification round-trip."
    )]
    public void Segment_Preserved_AfterConversion()
    {
        var englishVers = _englishScrText.Settings.Versification;

        var input = new VerseRef("PSA", "23", "1a", englishVers);
        Assert.That(input.Segment(), Is.EqualTo("a"), "Premise: segment must be 'a'");

        var result = _service.MapVerseRefBetweenProjects(input, _englishId, _englishId);

        Assert.That(result.Segment(), Is.EqualTo("a"));
    }

    [Test]
    [Description(
        "Project to standard versification: English Psalm 19:3 is Psalm 19:4 in the Original "
            + "(Hebrew) versification, where the psalm title is verse 1."
    )]
    public void ProjectToVersification_ConvertsEnglishPsalmToOriginal()
    {
        var input = new VerseRef("PSA 19:3", new ScrVers(ScrVersType.English));

        var result = _service.MapVerseRefFromProjectToVersification(input, _englishId, "Original");

        Assert.That(result.Versification, Is.EqualTo(new ScrVers(ScrVersType.Original)));
        Assert.That(result.ToString(), Is.EqualTo("PSA 19:4"));
    }

    [Test]
    [Description(
        "Standard versification to project: Original Psalm 19:4 is Psalm 19:3 in an English "
            + "project, and Original Malachi 3:19 is Malachi 4:1."
    )]
    public void VersificationToProject_ConvertsOriginalToEnglish()
    {
        var original = new ScrVers(ScrVersType.Original);

        var psalm = _service.MapVerseRefFromVersificationToProject(
            new VerseRef("PSA 19:4", original),
            "Original",
            _englishId
        );
        var malachi = _service.MapVerseRefFromVersificationToProject(
            new VerseRef("MAL 3:19", original),
            "Original",
            _englishId
        );

        Assert.That(psalm.Versification, Is.EqualTo(_englishScrText.Settings.Versification));
        Assert.That(psalm.ToString(), Is.EqualTo("PSA 19:3"));
        Assert.That(malachi.ToString(), Is.EqualTo("MAL 4:1"));
    }

    [Test]
    [Description(
        "The source frame is grounded in the named versification, not the input ref's own: an "
            + "input tagged English but named Original converts as Original."
    )]
    public void VersificationToProject_GroundsSourceInName()
    {
        var input = new VerseRef("PSA 19:4", new ScrVers(ScrVersType.English));

        var result = _service.MapVerseRefFromVersificationToProject(input, "Original", _englishId);

        Assert.That(result.ToString(), Is.EqualTo("PSA 19:3"));
    }

    [Test]
    [Description("Null sourceProjectId: the source frame is unknown, so nothing is converted.")]
    public void ProjectToVersification_NullSource_ReturnsUnchanged()
    {
        var input = new VerseRef("PSA 19:3", new ScrVers(ScrVersType.English));

        var result = _service.MapVerseRefFromProjectToVersification(input, null, "Original");

        Assert.That(result.BBBCCCVVV, Is.EqualTo(input.BBBCCCVVV));
        Assert.That(result.Versification, Is.EqualTo(input.Versification));
    }

    [Test]
    [Description(
        "A name that is not a standard versification (including Unknown, which has no mapping, "
            + "and a wrongly cased name) throws, naming the versification as the failing frame."
    )]
    [TestCase("Hebrew")]
    [TestCase("Unknown")]
    [TestCase("original")]
    [TestCase("99")]
    public void NotAStandardVersification_Throws(string name)
    {
        var input = new VerseRef("PSA 19:3", new ScrVers(ScrVersType.English));

        var toVersification = Assert.Throws<VersificationConversionException>(
            () => _service.MapVerseRefFromProjectToVersification(input, _englishId, name)
        );
        var toProject = Assert.Throws<VersificationConversionException>(
            () => _service.MapVerseRefFromVersificationToProject(input, name, _englishId)
        );

        Assert.That(toVersification!.TargetProjectId, Is.EqualTo($"versification {name}"));
        Assert.That(toProject!.SourceProjectId, Is.EqualTo($"versification {name}"));
    }

    [Test]
    [Description("An unresolvable project throws in both directions.")]
    public void StandardVersification_UnresolvableProject_Throws()
    {
        var input = new VerseRef("PSA 19:3", new ScrVers(ScrVersType.English));

        Assert.Throws<VersificationConversionException>(
            () =>
                _service.MapVerseRefFromProjectToVersification(
                    input,
                    "not-a-real-project",
                    "Original"
                )
        );
        Assert.Throws<VersificationConversionException>(
            () =>
                _service.MapVerseRefFromVersificationToProject(
                    input,
                    "Original",
                    "not-a-real-project"
                )
        );
    }

    [Test]
    [Description(
        "Between two standard versifications: Original Psalm 45:4 is English Psalm 45:3, and "
            + "English Malachi 4:1 is Original Malachi 3:19. The source is grounded in its name."
    )]
    public void BetweenVersifications_ConvertsBothWays()
    {
        var toEnglish = _service.MapVerseRefBetweenVersifications(
            new VerseRef("PSA 45:4", new ScrVers(ScrVersType.English)),
            "Original",
            "English"
        );
        var toOriginal = _service.MapVerseRefBetweenVersifications(
            new VerseRef("MAL 4:1", new ScrVers(ScrVersType.Original)),
            "English",
            "Original"
        );

        Assert.That(toEnglish.ToString(), Is.EqualTo("PSA 45:3"));
        Assert.That(toEnglish.Versification, Is.EqualTo(new ScrVers(ScrVersType.English)));
        Assert.That(toOriginal.ToString(), Is.EqualTo("MAL 3:19"));
    }

    [Test]
    [Description("A name that is not a standard versification throws, on either side.")]
    public void BetweenVersifications_NotAStandardVersification_Throws()
    {
        var input = new VerseRef("PSA 19:3", new ScrVers(ScrVersType.English));

        var badSource = Assert.Throws<VersificationConversionException>(
            () => _service.MapVerseRefBetweenVersifications(input, "Hebrew", "English")
        );
        var badTarget = Assert.Throws<VersificationConversionException>(
            () => _service.MapVerseRefBetweenVersifications(input, "English", "Hebrew")
        );

        Assert.That(badSource!.SourceProjectId, Is.EqualTo("versification Hebrew"));
        Assert.That(badTarget!.TargetProjectId, Is.EqualTo("versification Hebrew"));
    }

    [Test]
    [Description(
        "InitializeAsync registers the between-versifications command under its exact wire name "
            + "with experimental docs listing its positional parameters."
    )]
    public async Task InitializeAsync_RegistersBetweenVersificationsCommand()
    {
        const string between = "command:platformScripture.mapVerseRefBetweenVersifications";

        await _service.InitializeAsync();

        Assert.That(Client.IsHandlerRegistered(between), Is.True);
        var docs = Client.GetDocumentationFor(between);
        Assert.That(docs!.Method.Experimental, Is.True);
        Assert.That(
            docs.Method.Params.Select(p => p.Name),
            Is.EqualTo(new[] { "verseRef", "sourceVersification", "targetVersification" })
        );
    }

    [Test]
    [Description(
        "InitializeAsync registers both standard-versification commands under their exact wire "
            + "names with experimental docs listing their positional parameters."
    )]
    public async Task InitializeAsync_RegistersStandardVersificationCommands()
    {
        const string toVersification =
            "command:platformScripture.mapVerseRefFromProjectToVersification";
        const string toProject = "command:platformScripture.mapVerseRefFromVersificationToProject";

        await _service.InitializeAsync();

        Assert.That(Client.IsHandlerRegistered(toVersification), Is.True);
        Assert.That(Client.IsHandlerRegistered(toProject), Is.True);
        var toVersificationDocs = Client.GetDocumentationFor(toVersification);
        var toProjectDocs = Client.GetDocumentationFor(toProject);
        Assert.That(toVersificationDocs!.Method.Experimental, Is.True);
        Assert.That(toProjectDocs!.Method.Experimental, Is.True);
        Assert.That(
            toVersificationDocs.Method.Params.Select(p => p.Name),
            Is.EqualTo(new[] { "verseRef", "sourceProjectId", "targetVersification" })
        );
        Assert.That(
            toProjectDocs.Method.Params.Select(p => p.Name),
            Is.EqualTo(new[] { "verseRef", "sourceVersification", "targetProjectId" })
        );
    }

    [Test]
    [Description(
        "InitializeAsync registers the mapVerseRefBetweenProjects command under its exact wire "
            + "name with experimental OpenRPC docs describing its three positional parameters."
    )]
    public async Task InitializeAsync_RegistersCommandWithExperimentalDocs()
    {
        const string wireName = "command:platformScripture.mapVerseRefBetweenProjects";

        await _service.InitializeAsync();

        Assert.That(
            Client.IsHandlerRegistered(wireName),
            Is.True,
            "command handler registered under its exact wire name"
        );

        var docs = Client.GetDocumentationFor(wireName);
        Assert.That(docs, Is.Not.Null, "command registered with OpenRPC documentation");
        Assert.That(docs!.Method.Experimental, Is.True, "command marked experimental");
        Assert.That(
            docs.Method.Params.Select(p => p.Name),
            Is.EqualTo(new[] { "verseRef", "sourceProjectId", "targetProjectId" }),
            "documents verseRef, sourceProjectId, targetProjectId in positional order"
        );
    }
}
