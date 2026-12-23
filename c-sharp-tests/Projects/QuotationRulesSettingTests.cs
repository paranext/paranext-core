using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Text.Json.Nodes;
using Paranext.DataProvider.Checks;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Projects.SendReceive;
using Paranext.DataProvider.Services;
using Paratext.Data;
using Paratext.Data.Checking;
using Paratext.Data.ProjectSettingsAccess;
using Paratext.Data.Users;

namespace TestParanextDataProvider.Projects;

/// <summary>
/// The <c>platformScripture.quotationRules</c> project setting: one object read from and written
/// to the project's Quotation rules through Paratext's typed project settings.
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
[NonParallelizable]
internal class QuotationRulesSettingTests : PapiTestBase
{
    private DummyScrText _scrText = null!;
    private string _projectId = null!;
    private DummyParatextProjectDataProvider _provider = null!;

    [SetUp]
    public override async Task TestSetupAsync()
    {
        await base.TestSetupAsync();
        SendReceiveWriteLock.ResetForTests();

        // SetProjectSetting asks the settings service whether a value is valid before writing it
        await Client.RegisterRequestHandlerAsync(
            "object:ProjectSettingsService.isValid",
            new Func<string, object?, object?, object?, bool>(
                (key, newValue, currentValue, allChanges) => true
            ),
            null
        );

        _scrText = CreateDummyProject();
        ProjectDetails projectDetails = CreateProjectDetails(_scrText);
        _projectId = projectDetails.Metadata.Id;
        ParatextProjects.FakeAddProject(projectDetails, _scrText);
        _provider = new DummyParatextProjectDataProvider(
            "quotationRulesProject",
            Client,
            projectDetails,
            ParatextProjects
        );
    }

    [TearDown]
    public void TearDown()
    {
        SendReceiveWriteLock.ResetForTests();
        _scrText?.Dispose();
    }

    #region Helpers

    private static QuotationLevel Level(string open, string continuer, string close) =>
        new()
        {
            Open = open,
            Continuer = continuer,
            Close = close,
        };

    /// <summary>Stores a value under a Settings.xml key as Paratext 9 left it</summary>
    private void Store(string key, string value) => Store(_scrText, key, value);

    private static void Store(ScrText project, string key, string value) =>
        project.Settings.ParametersDictionary[key] = value;

    private string? Stored(string key) =>
        _scrText.Settings.ParametersDictionary.TryGetValue(key, out string? value) ? value : null;

    /// <summary>The usual English rules, as Paratext 9 stores them</summary>
    private void StoreUsualEnglishRules() => StoreUsualEnglishRules(_scrText);

    private static void StoreUsualEnglishRules(ScrText project)
    {
        Store(project, "Quotes", "“ ”");
        Store(project, "InnerQuotes", "‘ ’");
        Store(project, "InnerInnerQuotes", "“ ”");
        Store(project, "Continuer", "“");
        Store(project, "ContinueQuotes", "Yes");
        Store(project, "InnerContinuer", "‘");
        Store(project, "ContinueInnerQuotes", "Yes");
        Store(project, "InnerInnerContinuer", "“");
        Store(project, "VerboseQuotes", "No");
        Store(project, "QuoteClosesAllQuoteLevels", "No");
        Store(project, "ContinueAt", "p p/q1 b/q1");
    }

    private QuotationRules GetRules() =>
        (QuotationRules)_provider.GetProjectSetting(ProjectSettingsNames.PB_QUOTATION_RULES)!;

    /// <summary>Saves the rules as the extensions send them, as JSON</summary>
    private void SaveRules(QuotationRules rules) =>
        _provider.SetProjectSetting(
            ProjectSettingsNames.PB_QUOTATION_RULES,
            JsonSerializer.SerializeToElement(rules, WireSerializerOptions())
        );

    private void SaveRules(string json) =>
        _provider.SetProjectSetting(ProjectSettingsNames.PB_QUOTATION_RULES, json);

    /// <summary>Everything the project stores, by Settings.xml key</summary>
    private Dictionary<string, string> StoredSettings() =>
        new(_scrText.Settings.ParametersDictionary);

    // The types Paratext works out under Recommended
    private static readonly string[] RecommendedExpectedTypes =
    [
        "Normal",
        "ImplicitWithPotentialSelfQuote",
        "Quotation",
    ];
    private static readonly string[] RecommendedUnexpectedTypes = ["Hypothetical", "Implicit"];

    private static readonly QuotationRules UsualEnglishRules =
        new()
        {
            Levels = [Level("“", "“", "”"), Level("‘", "‘", "’"), Level("“", "“", "”")],
            FirstLevelStored = true,
            ContinueAt = "p p/q1 b/q1",
            ClosesAllLevels = false,
            ListAllMarksNearErrors = false,
            Spaces = new QuotationSpaces(),
            QuotationTypes = new QuotationTypeSettings
            {
                Option = QuotationTypesSettingsOption.Recommended,
                CheckEnabled = false,
                Expected = RecommendedExpectedTypes,
                Unexpected = RecommendedUnexpectedTypes,
            },
            ApplyInFootnoteCitations = true,
        };

    /// <summary>Asserts that two rules hold the same values, lists compared item by item</summary>
    private static void AssertSameRules(QuotationRules actual, QuotationRules expected) =>
        Assert.That(
            JsonSerializer.Serialize(actual, WireSerializerOptions()),
            Is.EqualTo(JsonSerializer.Serialize(expected, WireSerializerOptions()))
        );

    private CheckSetupState QuotationsSetupStatus() =>
        new CheckRunner(
            Client,
            new InventoryDataProvider(Client, ParatextProjects)
        ).LookUpCheckSetupStatus(CheckType.Quotation.InternalValue, _projectId);

    #endregion

    #region Get

    [Test]
    public void Get_UsualEnglishRules_ReturnsTheLevelsContinueAtAndOptionsAsStored()
    {
        StoreUsualEnglishRules();

        QuotationRules rules = GetRules();

        Assert.That(
            rules.Levels,
            Is.EqualTo(new[] { Level("“", "“", "”"), Level("‘", "‘", "’"), Level("“", "“", "”") })
        );
        Assert.That(rules.ContinueAt, Is.EqualTo("p p/q1 b/q1"));
        Assert.That(rules.ClosesAllLevels, Is.False);
        Assert.That(rules.ListAllMarksNearErrors, Is.False);
        // Paratext applies the rules in footnote citations unless the project says otherwise
        Assert.That(rules.ApplyInFootnoteCitations, Is.True);
    }

    [Test]
    public void Get_OptionsTurnedTheOtherWay_ReturnsThemAsStored()
    {
        StoreUsualEnglishRules();
        Store("VerboseQuotes", "Yes");
        Store("ApplyQuoteRulesInFootnoteCitations", "F");

        QuotationRules rules = GetRules();

        Assert.That(rules.ClosesAllLevels, Is.False);
        Assert.That(rules.ListAllMarksNearErrors, Is.True);
        Assert.That(rules.ApplyInFootnoteCitations, Is.False);

        Store("QuoteClosesAllQuoteLevels", "Yes");
        Assert.That(GetRules().ClosesAllLevels, Is.True);
    }

    [Test]
    public void Get_QuotationMarksNotUsed_ReadsAnEmptyFirstLevel()
    {
        StoreUsualEnglishRules();
        Store("Quotes", "none");

        QuotationRules rules = GetRules();

        Assert.That(rules.Levels[0].Open, Is.Empty);
        Assert.That(rules.Levels[0].Close, Is.Empty);
        Assert.That(rules.FirstLevelStored, Is.True, "not used, unlike never set up");
        // The other levels read as stored
        Assert.That(rules.Levels[1], Is.EqualTo(Level("‘", "‘", "’")));
    }

    [Test]
    public void Get_MarksWithAlternates_ReadsEachAlternateAfterABar()
    {
        StoreUsualEnglishRules();
        Store("Quotes", "“|« ”|»");
        Store("Continuer", "“|«");

        QuotationRules rules = GetRules();

        Assert.That(rules.Levels[0], Is.EqualTo(Level("“|«", "“|«", "”|»")));
    }

    [Test]
    public void Get_NoRulesStored_ReadsEmptyLevelsAndRecommendedTypes()
    {
        QuotationRules rules = GetRules();

        Assert.That(
            rules.Levels,
            Is.EqualTo(new[] { Level("", "", ""), Level("", "", ""), Level("", "", "") })
        );
        Assert.That(rules.FirstLevelStored, Is.False, "never set up, unlike not used");
        Assert.That(rules.ContinueAt, Is.Empty);
        Assert.That(rules.Spaces, Is.EqualTo(new QuotationSpaces()));
        Assert.That(
            rules.QuotationTypes.Option,
            Is.EqualTo(QuotationTypesSettingsOption.Recommended)
        );
        Assert.That(rules.QuotationTypes.CheckEnabled, Is.False);
    }

    [Test]
    public void Get_SpacesStored_ReadsThemAsStored()
    {
        StoreUsualEnglishRules();
        Store("QuoteFirstLevelSpace", "U+00A0");
        Store("QuoteSecondLevelSpace", "ANY");
        Store("QuoteThirdLevelSpace", "");

        QuotationRules rules = GetRules();

        Assert.That(
            rules.Spaces,
            Is.EqualTo(
                new QuotationSpaces
                {
                    FirstLevel = "U+00A0",
                    SecondLevel = "ANY",
                    ThirdLevel = "",
                }
            )
        );
    }

    /// <summary>
    /// A Study Bible Additions project's Quotations check uses its base project's rules, so those are
    /// what it reads, even where it stores a key of its own
    /// </summary>
    [Test]
    public void Get_StudyBibleAdditionsProject_ReadsItsBaseProjectsRules()
    {
        using DummyScrText baseScrText = CreateDummyProject();
        StoreUsualEnglishRules(baseScrText);
        ParatextProjects.FakeAddProject(CreateProjectDetails(baseScrText), baseScrText);
        _scrText.Settings.TranslationInfo = new TranslationInformation(
            ProjectType.StudyBibleAdditions,
            baseScrText
        );
        Store("Quotes", "« »");
        Store("ContinueAt", "p");

        AssertSameRules(GetRules(), UsualEnglishRules);
    }

    [Test]
    public void Get_OnTheWire_UsesTheNamesTheExtensionsRead()
    {
        StoreUsualEnglishRules();
        Store("QuoteFirstLevelSpace", "U+00A0");

        JsonNode wire = JsonNode.Parse(
            JsonSerializer.Serialize(GetRules(), WireSerializerOptions())
        )!;

        JsonNode expected = JsonNode.Parse(
            """{"levels":[{"open":"“","continuer":"“","close":"”"},{"open":"‘","continuer":"‘","close":"’"},{"open":"“","continuer":"“","close":"”"}],"firstLevelStored":true,"continueAt":"p p/q1 b/q1","closesAllLevels":false,"listAllMarksNearErrors":false,"spaces":{"firstLevel":"U+00A0"},"quotationTypes":{"option":"recommended","checkEnabled":false,"expected":["Normal","ImplicitWithPotentialSelfQuote","Quotation"],"unexpected":["Hypothetical","Implicit"]},"applyInFootnoteCitations":true}"""
        )!;
        Assert.That(JsonNode.DeepEquals(wire, expected), Is.True, wire.ToJsonString());
    }

    /// <summary>
    /// The default projectSettings.json registers is what a Paratext project with nothing stored
    /// reads. Resetting the setting saves it, which leaves the first level unstored, as
    /// <c>firstLevelStored</c> is false.
    /// </summary>
    [Test]
    public void PlatformScriptureContribution_RegisteredDefault_IsWhatAProjectWithNoneStoredReads()
    {
        string relativePath = Path.Combine(
            "extensions",
            "src",
            "platform-scripture",
            "contributions",
            "projectSettings.json"
        );
        DirectoryInfo? repoRoot = new(AppContext.BaseDirectory);
        while (repoRoot != null && !File.Exists(Path.Combine(repoRoot.FullName, relativePath)))
            repoRoot = repoRoot.Parent;
        Assert.That(repoRoot, Is.Not.Null, $"{relativePath} not found above the test assembly");
        JsonNode contribution = JsonNode.Parse(
            File.ReadAllText(Path.Combine(repoRoot!.FullName, relativePath))
        )!;

        JsonNode registeredDefault = contribution
            .AsArray()
            .Select(group => group?["properties"]?[ProjectSettingsNames.PB_QUOTATION_RULES])
            .Single(setting => setting != null)!["default"]!;

        Assert.That(
            JsonNode.DeepEquals(
                registeredDefault,
                JsonSerializer.SerializeToNode(GetRules(), WireSerializerOptions())
            ),
            Is.True,
            registeredDefault.ToJsonString()
        );
    }

    #endregion

    #region Set

    [Test]
    public void Set_EveryPartChanged_ReadsBackAsSaved()
    {
        StoreUsualEnglishRules();
        var saved = new QuotationRules
        {
            Levels = [Level("«", "»", "»"), Level("‹", "", "›"), Level("“", "", "”")],
            FirstLevelStored = true,
            ContinueAt = "p q1",
            ClosesAllLevels = true,
            ListAllMarksNearErrors = true,
            Spaces = new QuotationSpaces
            {
                FirstLevel = "U+202F",
                SecondLevel = "ANY",
                ThirdLevel = "",
            },
            QuotationTypes = new QuotationTypeSettings
            {
                Option = QuotationTypesSettingsOption.Custom,
                CheckEnabled = true,
                Expected = ["Normal", "Quotation"],
                Unexpected = ["Hypothetical"],
            },
            ApplyInFootnoteCitations = false,
        };

        SaveRules(saved);

        AssertSameRules(GetRules(), saved);
    }

    [Test]
    public void Set_EveryPartChanged_StoresEachUnderParatextsKey()
    {
        StoreUsualEnglishRules();

        SaveRules(
            UsualEnglishRules with
            {
                Levels = [Level("«", "»", "»"), Level("‹", "", "›"), Level("", "", "")],
                ContinueAt = "p q1",
                ClosesAllLevels = true,
                ListAllMarksNearErrors = true,
                Spaces = new QuotationSpaces { FirstLevel = "U+202F" },
                ApplyInFootnoteCitations = false,
            }
        );

        Assert.Multiple(() =>
        {
            Assert.That(Stored("Quotes"), Is.EqualTo("« »"));
            Assert.That(Stored("InnerQuotes"), Is.EqualTo("‹ ›"));
            Assert.That(Stored("InnerInnerQuotes"), Is.Empty);
            Assert.That(Stored("Continuer"), Is.EqualTo("»"));
            Assert.That(Stored("ContinueQuotes"), Is.EqualTo("Yes"));
            Assert.That(Stored("InnerContinuer"), Is.Empty);
            // Paratext keeps whether quotes continue in step with the continuing marks
            Assert.That(Stored("ContinueInnerQuotes"), Is.EqualTo("No"));
            Assert.That(Stored("InnerInnerContinuer"), Is.Empty);
            Assert.That(Stored("ContinueAt"), Is.EqualTo("p q1"));
            Assert.That(Stored("QuoteClosesAllQuoteLevels"), Is.EqualTo("Yes"));
            Assert.That(Stored("VerboseQuotes"), Is.EqualTo("Yes"));
            Assert.That(Stored("QuoteFirstLevelSpace"), Is.EqualTo("U+202F"));
            Assert.That(Stored("ApplyQuoteRulesInFootnoteCitations"), Is.EqualTo("F"));
        });
    }

    [Test]
    public void Set_NoSpaceGivenForALevel_StoresNoneForIt()
    {
        StoreUsualEnglishRules();
        Store("QuoteSecondLevelSpace", "U+00A0");

        SaveRules(UsualEnglishRules);

        Assert.That(Stored("QuoteSecondLevelSpace"), Is.Null);
        Assert.That(GetRules().Spaces, Is.EqualTo(new QuotationSpaces()));
    }

    [Test]
    public void Set_FirstLevelEmpty_StoresNoneAndTheQuotationsCheckSaysQuotationMarksAreNotUsed()
    {
        StoreUsualEnglishRules();
        // The positive control: the stored rules are ready to check with
        Assert.That(QuotationsSetupStatus().Status, Is.EqualTo(CheckSetupStatus.Ready));

        SaveRules(
            UsualEnglishRules with
            {
                Levels =
                [
                    Level("", "", ""),
                    UsualEnglishRules.Levels[1],
                    UsualEnglishRules.Levels[2],
                ],
            }
        );

        Assert.That(Stored("Quotes"), Is.EqualTo("none"));
        Assert.That(GetRules().Levels[0], Is.EqualTo(Level("", "", "")));
        Assert.That(
            QuotationsSetupStatus(),
            Is.EqualTo(
                new CheckSetupState(
                    CheckSetupStatus.NotApplicable,
                    CheckSetupStatus.QuotationMarksNotUsedReason
                )
            )
        );
    }

    /// <summary>
    /// Saving what a project that was never set up reads, with another part changed, leaves its
    /// first level unstored, so the Quotations check still asks for setup rather than taking it as
    /// a project that uses no quotation marks
    /// </summary>
    [Test]
    public void Set_ReadOfAProjectNeverSetUp_LeavesTheFirstLevelUnstored()
    {
        // The positive control: with nothing stored, the Quotations check needs setting up
        Assert.That(QuotationsSetupStatus().Status, Is.EqualTo(CheckSetupStatus.SetupRequired));

        SaveRules(GetRules() with { ContinueAt = "p" });

        Assert.That(Stored("Quotes"), Is.Null);
        Assert.That(GetRules().FirstLevelStored, Is.False);
        Assert.That(Stored("ContinueAt"), Is.EqualTo("p"));
        Assert.That(QuotationsSetupStatus().Status, Is.EqualTo(CheckSetupStatus.SetupRequired));
    }

    /// <summary>
    /// Saving an empty first level that isn't stored, as resetting the setting to the registered
    /// default does, takes stored rules back to never set up
    /// </summary>
    [Test]
    public void Set_EmptyFirstLevelNotStored_RemovesTheStoredFirstLevel()
    {
        StoreUsualEnglishRules();

        SaveRules(
            UsualEnglishRules with
            {
                Levels = [Level("", "", ""), Level("", "", ""), Level("", "", "")],
                FirstLevelStored = false,
            }
        );

        Assert.That(Stored("Quotes"), Is.Null);
        Assert.That(QuotationsSetupStatus().Status, Is.EqualTo(CheckSetupStatus.SetupRequired));
    }

    /// <summary>
    /// Taking the first level back to unstored also clears the quotation information ParatextData
    /// caches for the Quotations check, so the check doesn't keep the old marks
    /// </summary>
    [Test]
    public void Set_EmptyFirstLevelNotStored_ClearsTheCachedQuotationInformation()
    {
        SaveRules(
            UsualEnglishRules with
            {
                Levels = [Level("“", "", "”"), Level("", "", ""), Level("", "", "")],
                ContinueAt = "",
            }
        );
        // The positive control: the marks just saved are in effect
        Assert.That(() => _scrText.QuotationMarkInfo, Throws.Nothing);

        SaveRules(
            UsualEnglishRules with
            {
                Levels = [Level("", "", ""), Level("", "", ""), Level("", "", "")],
                FirstLevelStored = false,
                ContinueAt = "",
            }
        );

        Assert.That(Stored("Quotes"), Is.Null);
        Assert.That(
            () => _scrText.QuotationMarkInfo,
            Throws.InstanceOf<InvalidQuoteSettingsException>()
        );
    }

    /// <summary>A first level with marks is stored whatever <c>firstLevelStored</c> says</summary>
    [Test]
    public void Set_MarksWithFirstLevelNotStored_StoresTheMarks()
    {
        SaveRules(UsualEnglishRules with { FirstLevelStored = false });

        Assert.That(Stored("Quotes"), Is.EqualTo("“ ”"));
        Assert.That(GetRules().FirstLevelStored, Is.True);
    }

    [Test]
    public void Set_MarksWithAlternates_StoresThemAsParatextDoesAndReadsThemBack()
    {
        StoreUsualEnglishRules();
        QuotationLevel withAlternates = Level("“|«", "“|«", "”|»");

        SaveRules(
            UsualEnglishRules with
            {
                Levels = [withAlternates, UsualEnglishRules.Levels[1], UsualEnglishRules.Levels[2]],
            }
        );

        Assert.That(Stored("Quotes"), Is.EqualTo("“|« ”|»"));
        Assert.That(Stored("Continuer"), Is.EqualTo("“|«"));
        Assert.That(GetRules().Levels[0], Is.EqualTo(withAlternates));
    }

    [Test]
    public void Set_Recommended_StoresNoTypesAndStillReadsTheRecommendedTypes()
    {
        StoreUsualEnglishRules();
        Store("QuotationTypesOption", "Custom");
        Store("ExpectedQuoteTypes", "Normal");
        Store("UnexpectedQuoteTypes", "Quotation");

        SaveRules(
            UsualEnglishRules with
            {
                QuotationTypes = new QuotationTypeSettings
                {
                    Option = QuotationTypesSettingsOption.Recommended,
                    CheckEnabled = true,
                    Expected = ["Hypothetical"],
                    Unexpected = ["Normal"],
                },
            }
        );

        Assert.That(Stored("QuotationTypesOption"), Is.EqualTo("Recommended"));
        Assert.That(Stored("ExpectedQuoteTypes"), Is.Null);
        Assert.That(Stored("UnexpectedQuoteTypes"), Is.Null);
        QuotationTypeSettings read = GetRules().QuotationTypes;
        Assert.That(read.Option, Is.EqualTo(QuotationTypesSettingsOption.Recommended));
        Assert.That(read.CheckEnabled, Is.True);
        Assert.That(read.Expected, Is.EqualTo(RecommendedExpectedTypes));
        Assert.That(read.Unexpected, Is.EqualTo(RecommendedUnexpectedTypes));
    }

    [Test]
    public void Set_Custom_StoresTheTypesGivenAndReadsThemBack()
    {
        StoreUsualEnglishRules();

        SaveRules(
            UsualEnglishRules with
            {
                QuotationTypes = new QuotationTypeSettings
                {
                    Option = QuotationTypesSettingsOption.Custom,
                    CheckEnabled = true,
                    Expected = ["Normal", "Quotation"],
                    Unexpected = [],
                },
            }
        );

        Assert.That(Stored("QuotationTypesOption"), Is.EqualTo("Custom"));
        Assert.That(Stored("ExpectedQuoteTypes"), Is.EqualTo("Normal,Quotation"));
        Assert.That(Stored("UnexpectedQuoteTypes"), Is.Empty);
        Assert.That(Stored("QuoteTypesCheckEnabled"), Is.EqualTo("T"));
        QuotationTypeSettings read = GetRules().QuotationTypes;
        Assert.That(read.Option, Is.EqualTo(QuotationTypesSettingsOption.Custom));
        Assert.That(read.Expected, Is.EqualTo(new[] { "Normal", "Quotation" }));
        Assert.That(read.Unexpected, Is.Empty);
    }

    private static string WithoutPart(string part)
    {
        JsonObject rules = JsonSerializer
            .SerializeToNode(UsualEnglishRules, WireSerializerOptions())!
            .AsObject();
        rules.Remove(part);
        return rules.ToJsonString();
    }

    private static string WithPart(string part, JsonNode? value)
    {
        JsonObject rules = JsonSerializer
            .SerializeToNode(UsualEnglishRules, WireSerializerOptions())!
            .AsObject();
        rules[part] = value;
        return rules.ToJsonString();
    }

    private static string WithQuotationTypes(string list, JsonNode? value)
    {
        JsonObject rules = JsonSerializer
            .SerializeToNode(UsualEnglishRules, WireSerializerOptions())!
            .AsObject();
        rules["quotationTypes"]![list] = value;
        return rules.ToJsonString();
    }

    private static IEnumerable<TestCaseData> MalformedRules()
    {
        yield return new TestCaseData(WithoutPart("applyInFootnoteCitations")).SetName(
            "Set_MalformedRules_WritesNothing(a part left out)"
        );
        yield return new TestCaseData(WithPart("continueAt", null)).SetName(
            "Set_MalformedRules_WritesNothing(a null part)"
        );
        yield return new TestCaseData(
            WithPart(
                "levels",
                JsonNode.Parse(
                    """[{"open":"«","continuer":"","close":"»"},{"open":"","continuer":"","close":""}]"""
                )
            )
        ).SetName("Set_MalformedRules_WritesNothing(two levels)");
        yield return new TestCaseData(
            WithPart(
                "levels",
                JsonNode.Parse(
                    """[{"open":"«","continuer":"","close":"»"},null,{"open":"","continuer":"","close":""}]"""
                )
            )
        ).SetName("Set_MalformedRules_WritesNothing(a null level)");
        yield return new TestCaseData("null").SetName("Set_MalformedRules_WritesNothing(null)");
        // A null type would be stored as an empty name, such as "Normal,"
        yield return new TestCaseData(
            WithQuotationTypes("expected", JsonNode.Parse("""["Normal",null]"""))
        ).SetName("Set_MalformedRules_WritesNothing(a null expected type)");
        yield return new TestCaseData(
            WithQuotationTypes("unexpected", JsonNode.Parse("""[null]"""))
        ).SetName("Set_MalformedRules_WritesNothing(a null unexpected type)");
        yield return new TestCaseData(WithQuotationTypes("option", 99)).SetName(
            "Set_MalformedRules_WritesNothing(an option given as an undefined number)"
        );
        // Paratext stores the types as one comma-separated list, so neither would read back
        yield return new TestCaseData(
            WithQuotationTypes("expected", JsonNode.Parse("""["Normal",""]"""))
        ).SetName("Set_MalformedRules_WritesNothing(an empty type name)");
        yield return new TestCaseData(
            WithQuotationTypes("unexpected", JsonNode.Parse("""["Hypo,thetical"]"""))
        ).SetName("Set_MalformedRules_WritesNothing(a type name with a comma)");
        // Control characters, and characters Settings.xml can't hold
        yield return new TestCaseData(
            WithPart(
                "levels",
                JsonNode.Parse(
                    """[{"open":"«\u0001","continuer":"","close":"»"},{"open":"","continuer":"","close":""},{"open":"","continuer":"","close":""}]"""
                )
            )
        ).SetName("Set_MalformedRules_WritesNothing(a control character in a mark)");
        yield return new TestCaseData(
            WithPart(
                "levels",
                JsonNode.Parse(
                    """[{"open":"«","continuer":"\uFFFE","close":"»"},{"open":"","continuer":"","close":""},{"open":"","continuer":"","close":""}]"""
                )
            )
        ).SetName("Set_MalformedRules_WritesNothing(a character XML can't hold in a mark)");
        yield return new TestCaseData(WithPart("continueAt", "p\nq1")).SetName(
            "Set_MalformedRules_WritesNothing(a line break in continueAt)"
        );
        yield return new TestCaseData(
            WithPart("spaces", JsonNode.Parse("""{"firstLevel":"U+00A0\t"}"""))
        ).SetName("Set_MalformedRules_WritesNothing(a control character in a space)");
        yield return new TestCaseData(
            WithQuotationTypes("expected", JsonNode.Parse("""["Normal\u0085"]"""))
        ).SetName("Set_MalformedRules_WritesNothing(a control character in a type name)");
    }

    [TestCaseSource(nameof(MalformedRules))]
    public void Set_MalformedRules_WritesNothing(string json)
    {
        StoreUsualEnglishRules();
        Dictionary<string, string> before = StoredSettings();

        // Refused before anything is written, not undone after a failed save
        Assert.That(() => SaveRules(json), Throws.InstanceOf<InvalidDataException>());

        Assert.That(StoredSettings(), Is.EquivalentTo(before));
    }

    private List<(string eventType, object? eventParameters)> TakeSentEvents()
    {
        var events = new List<(string eventType, object? eventParameters)>();
        while (Client.SentEventCount > 0)
            events.Add(Client.NextSentEvent);
        return events;
    }

    [Test]
    public void Set_SendsOneSettingUpdate()
    {
        StoreUsualEnglishRules();
        TakeSentEvents();

        SaveRules(UsualEnglishRules with { ContinueAt = "p" });

        // DummyPapiClient queues an event as it is sent, so the save's events are all here
        var events = TakeSentEvents();
        Assert.That(events, Has.Count.EqualTo(1));
        Assert.That(events[0].eventParameters, Does.Contain(ProjectDataType.SETTING));
    }

    // A shared project where the current user is not an administrator
    private sealed class NonAdministratorScrText : DummyScrText
    {
        private readonly NonAdministratorPermissionManager _permissions = new();
        public override PermissionManager Permissions => _permissions;

        private sealed class NonAdministratorPermissionManager : PermissionManager
        {
            protected override InternalProjectUserAccessData Data { get; set; } = new();
            public override bool AmAdministrator => false;
        }
    }

    /// <summary>Only administrators change the Quotation rules</summary>
    [Test]
    public void Set_NotAnAdministrator_IsRefusedAndWritesNothing()
    {
        using var scrText = new NonAdministratorScrText();
        ProjectDetails projectDetails = CreateProjectDetails(scrText);
        ParatextProjects.FakeAddProject(projectDetails, scrText);
        var provider = new DummyParatextProjectDataProvider(
            "quotationRulesNonAdministrator",
            Client,
            projectDetails,
            ParatextProjects
        );
        StoreUsualEnglishRules(scrText);
        var before = new Dictionary<string, string>(scrText.Settings.ParametersDictionary);
        QuotationRules changed = UsualEnglishRules with { ContinueAt = "q1" };
        // The positive control: an administrator's save of the same value succeeds
        SaveRules(changed);
        Assert.That(Stored("ContinueAt"), Is.EqualTo("q1"));

        Assert.That(
            () =>
                provider.SetProjectSetting(
                    ProjectSettingsNames.PB_QUOTATION_RULES,
                    JsonSerializer.SerializeToElement(changed, WireSerializerOptions())
                ),
            Throws.InstanceOf<UnauthorizedAccessException>()
        );

        Assert.That(scrText.Settings.ParametersDictionary, Is.EquivalentTo(before));
    }

    [Test]
    public void Set_WhileAnAutomaticSendReceiveRuns_IsRefusedAndWritesNothing()
    {
        StoreUsualEnglishRules();
        Dictionary<string, string> before = StoredSettings();
        SendReceiveWriteLock.SetSyncing([_projectId]);

        Assert.That(
            () => SaveRules(UsualEnglishRules with { ContinueAt = "p" }),
            Throws
                .InstanceOf<InvalidOperationException>()
                .With.Message.EndsWith(SendReceiveWriteLock.EditBlockedSentinel)
        );

        Assert.That(StoredSettings(), Is.EquivalentTo(before));
    }

    [Test]
    public void Set_StudyBibleAdditionsProject_IsRefusedAndWritesNothing()
    {
        StoreUsualEnglishRules();
        MakeStudyBibleAdditions(_scrText);
        Dictionary<string, string> before = StoredSettings();

        // Its Quotations check uses its base project's rules, so rules saved here would read back
        // without being in effect
        Assert.That(
            () => SaveRules(UsualEnglishRules with { ContinueAt = "p" }),
            Throws
                .InstanceOf<InvalidOperationException>()
                .With.Message.EqualTo(QuotationRules.StudyBibleAdditionsRefusal)
        );

        Assert.That(StoredSettings(), Is.EquivalentTo(before));
    }

    /// <summary>
    /// An auxiliary resource reads any quotation setting it doesn't store from its base project, but
    /// its Quotations check uses its own settings: a save stores every part it gives, so those stop
    /// following the base project, and a space left out still reads the base project's
    /// </summary>
    [Test]
    public void Set_AuxiliaryResource_StoresItsPartsAndASpaceLeftOutReadsTheBaseProjects()
    {
        using DummyScrText baseScrText = CreateDummyProject();
        StoreUsualEnglishRules(baseScrText);
        Store(baseScrText, "VerboseQuotes", "Yes");
        Store(baseScrText, "QuoteClosesAllQuoteLevels", "Yes");
        Store(baseScrText, "ApplyQuoteRulesInFootnoteCitations", "F");
        Store(baseScrText, "QuoteFirstLevelSpace", "U+00A0");
        Store(baseScrText, "QuoteSecondLevelSpace", "U+202F");
        ParatextProjects.FakeAddProject(CreateProjectDetails(baseScrText), baseScrText);
        _scrText.Settings.TranslationInfo = new TranslationInformation(
            ProjectType.AuxiliaryResource,
            baseScrText
        );
        var baseBefore = new Dictionary<string, string>(baseScrText.Settings.ParametersDictionary);
        // The positive control: before the save, the project reads its base project's rules
        QuotationRules before = GetRules();
        Assert.That(before.ListAllMarksNearErrors, Is.True);
        Assert.That(before.Spaces.SecondLevel, Is.EqualTo("U+202F"));

        QuotationRules saved = UsualEnglishRules with
        {
            Levels = [Level("«", "»", "»"), Level("‹", "", "›"), Level("", "", "")],
            ContinueAt = "p",
            Spaces = new QuotationSpaces { SecondLevel = "" },
        };
        SaveRules(saved);

        AssertSameRules(
            GetRules(),
            saved with
            {
                Spaces = new QuotationSpaces { FirstLevel = "U+00A0", SecondLevel = "" },
            }
        );
        Assert.That(Stored("QuoteFirstLevelSpace"), Is.Null);
        Assert.That(
            baseScrText.Settings.ParametersDictionary,
            Is.EquivalentTo(baseBefore),
            "the base project's settings are left as they were"
        );
    }

    #endregion
}
