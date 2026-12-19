using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Text.Json.Nodes;
using Paranext.DataProvider.JsonUtils;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Projects.SendReceive;
using Paranext.DataProvider.Services;
using Paratext.Data;
using Paratext.Data.ProjectSettingsAccess;
using Paratext.Data.Users;
using PtxUtils;

namespace TestParanextDataProvider.Projects;

/// <summary>
/// <c>platformScripture.numberSettings</c>: the project's Number settings, read and saved as one
/// object through Paratext's typed project settings.
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class NumberSettingsSettingTests : PapiTestBase
{
    private DummyScrText _scrText = null!;
    private string _projectId = null!;
    private DummyParatextProjectDataProvider _provider = null!;

    [SetUp]
    public override async Task TestSetupAsync()
    {
        await base.TestSetupAsync();
        SendReceiveWriteLock.ResetForTests();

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
            "numberSettingsTestProject",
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

    /// <summary>The setting as the TypeScript side receives it</summary>
    private JsonNode? ReadNumberSettings() =>
        JsonSerializer.SerializeToNode(
            _provider.GetProjectSetting(ProjectSettingsNames.PB_NUMBER_SETTINGS),
            SerializationOptions.CreateSerializationOptions()
        );

    /// <summary>Saves the setting as the TypeScript side sends it</summary>
    private bool SaveNumberSettings(string json) =>
        _provider.SetProjectSetting(
            ProjectSettingsNames.PB_NUMBER_SETTINGS,
            JsonDocument.Parse(json).RootElement
        );

    private Dictionary<string, string> StoredNumberSettings() =>
        _scrText
            .Settings.ParametersDictionary.Where(setting =>
                setting.Key.StartsWith("Number", StringComparison.Ordinal)
                || setting.Key == "HindiUrduNumberGrouping"
            )
            .ToDictionary();

    private static void AssertSameJson(JsonNode? actual, string expectedJson) =>
        Assert.That(
            JsonNode.DeepEquals(actual, JsonNode.Parse(expectedJson)),
            Is.True,
            $"Expected {expectedJson}\nbut was {actual?.ToJsonString()}"
        );

    // Paratext's defaults for a project that stores no Number settings
    private const string DefaultsNotReviewed = """
        {
          "decimalPoint": ".",
          "thousandsSeparator": ",",
          "grouping": "western",
          "initialPunctuation": "-+\"({<[$",
          "medialPunctuation": "-/",
          "finalPunctuation": ")}\">.!?:],;",
          "spaceBefore": "any",
          "spaceAfter": "any",
          "ordinalType": "suffix",
          "ordinals": "st nd rd th",
          "haveBeenReviewed": false
        }
        """;

    [Test]
    public void GetProjectSetting_NothingStored_ReturnsParatextDefaultsNotReviewed()
    {
        AssertSameJson(ReadNumberSettings(), DefaultsNotReviewed);
    }

    [Test]
    public void GetProjectSetting_MarksStoredWithSpaces_ReturnsTheMarksWithoutSpaces()
    {
        _scrText.Settings.ParametersDictionary["NumberInitialPunctuation"] = "( [";
        _scrText.Settings.ParametersDictionary["NumberMedialPunctuation"] = " - / ";
        _scrText.Settings.ParametersDictionary["NumberFinalPunctuation"] = ") ]";

        var read = ReadNumberSettings()!;
        Assert.Multiple(() =>
        {
            Assert.That(read["initialPunctuation"]!.GetValue<string>(), Is.EqualTo("(["));
            Assert.That(read["medialPunctuation"]!.GetValue<string>(), Is.EqualTo("-/"));
            Assert.That(read["finalPunctuation"]!.GetValue<string>(), Is.EqualTo(")]"));
        });
    }

    /// <summary>
    /// The default projectSettings.json registers is used only where no Paratext project answers,
    /// so it must be what a Paratext project with nothing stored reads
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

        JsonNode? registeredDefault = contribution
            .AsArray()
            .Select(group => group?["properties"]?[ProjectSettingsNames.PB_NUMBER_SETTINGS])
            .Single(setting => setting != null)!["default"];

        AssertSameJson(ReadNumberSettings(), registeredDefault!.ToJsonString());
    }

    // No field holds its default, so each one shows it was written
    private const string EveryFieldChanged = """
        {
          "decimalPoint": ",",
          "thousandsSeparator": ".",
          "grouping": "indian",
          "initialPunctuation": "(",
          "medialPunctuation": ":",
          "finalPunctuation": ")!",
          "spaceBefore": "\u00A0",
          "spaceAfter": "\u2009",
          "ordinalType": "prefix",
          "ordinals": "no n",
          "haveBeenReviewed": true
        }
        """;

    [Test]
    public void SetProjectSetting_EveryFieldChanged_ReadsBackAsSaved()
    {
        Assert.That(SaveNumberSettings(EveryFieldChanged), Is.True);

        AssertSameJson(ReadNumberSettings(), EveryFieldChanged);
    }

    [Test]
    public void SetProjectSetting_EveryFieldChanged_StoresEachUnderItsParatextName()
    {
        SaveNumberSettings(EveryFieldChanged);

        Assert.That(
            StoredNumberSettings(),
            Is.EquivalentTo(
                new Dictionary<string, string>
                {
                    ["NumberDecimalPoint"] = ",",
                    ["NumberThousandsSeparator"] = ".",
                    ["HindiUrduNumberGrouping"] = "T",
                    ["NumberInitialPunctuation"] = "(",
                    ["NumberMedialPunctuation"] = ":",
                    ["NumberFinalPunctuation"] = ")!",
                    ["NumberSpacing"] = "bothRequired",
                    ["NumberSpaceBeforeChar"] = "\u00A0",
                    ["NumberSpaceAfterChar"] = "\u2009",
                    ["NumberOrdinalType"] = "prefix",
                    ["NumberOrdinals"] = "no n",
                    ["NumberSettingsHaveBeenReviewed"] = "T",
                }
            )
        );
    }

    private static string With(string json, string field, JsonNode? value)
    {
        JsonNode settings = JsonNode.Parse(json)!;
        settings[field] = value;
        return settings.ToJsonString();
    }

    // The four fields whose default Paratext applies only until the settings are reviewed, each
    // with that default
    private static readonly object[] FieldsDefaultedUntilReviewed =
    [
        new object[] { "initialPunctuation", "-+\"({<[$" },
        new object[] { "medialPunctuation", "-/" },
        new object[] { "finalPunctuation", ")}\">.!?:],;" },
        new object[] { "ordinals", "st nd rd th" },
    ];

    [TestCaseSource(nameof(FieldsDefaultedUntilReviewed))]
    public void SetProjectSetting_FieldClearedAndReviewed_ReadsEmpty(string field, string _)
    {
        SaveNumberSettings(With(With(DefaultsNotReviewed, field, ""), "haveBeenReviewed", true));

        var read = ReadNumberSettings()!;
        Assert.That(read[field]!.GetValue<string>(), Is.Empty);
        Assert.That(read["haveBeenReviewed"]!.GetValue<bool>(), Is.True);
    }

    /// <summary>Paratext 9's Number settings window stores an emptied field as empty</summary>
    [TestCaseSource(nameof(FieldsDefaultedUntilReviewed))]
    public void SetProjectSetting_FieldClearedAndReviewed_StoresItEmpty(string field, string _)
    {
        SaveNumberSettings(With(With(DefaultsNotReviewed, field, ""), "haveBeenReviewed", true));

        Assert.That(StoredNumberSettings(), Does.ContainKey(ParatextName(field)));
        Assert.That(StoredNumberSettings()[ParatextName(field)], Is.Empty);
    }

    /// <summary>
    /// Left unstored, an emptied field reads as Paratext's default until the settings are reviewed
    /// </summary>
    [TestCaseSource(nameof(FieldsDefaultedUntilReviewed))]
    public void SetProjectSetting_FieldClearedNotReviewed_LeavesItUnstored(string field, string _)
    {
        SaveNumberSettings(EveryFieldChanged);

        SaveNumberSettings(With(DefaultsNotReviewed, field, ""));

        Assert.That(StoredNumberSettings(), Does.Not.ContainKey(ParatextName(field)));
    }

    private static string ParatextName(string field) =>
        field == "ordinals"
            ? "NumberOrdinals"
            : $"Number{char.ToUpperInvariant(field[0])}{field[1..]}";

    /// <summary>Paratext 9's Number settings window takes spaces out of the marks it stores</summary>
    [Test]
    public void SetProjectSetting_MarksWithSpaces_StoresTheMarksWithoutSpaces()
    {
        SaveNumberSettings(
            With(
                With(
                    With(EveryFieldChanged, "initialPunctuation", "( ["),
                    "medialPunctuation",
                    " - "
                ),
                "finalPunctuation",
                ") ]"
            )
        );

        var stored = StoredNumberSettings();
        Assert.Multiple(() =>
        {
            Assert.That(stored["NumberInitialPunctuation"], Is.EqualTo("(["));
            Assert.That(stored["NumberMedialPunctuation"], Is.EqualTo("-"));
            Assert.That(stored["NumberFinalPunctuation"], Is.EqualTo(")]"));
        });
    }

    [Test]
    public void SetProjectSetting_MarksOnlySpacesNotReviewed_LeavesThemUnstored()
    {
        SaveNumberSettings(EveryFieldChanged);

        SaveNumberSettings(With(DefaultsNotReviewed, "medialPunctuation", "  "));

        Assert.That(StoredNumberSettings(), Does.Not.ContainKey("NumberMedialPunctuation"));
        Assert.That(
            ReadNumberSettings()!["medialPunctuation"]!.GetValue<string>(),
            Is.EqualTo("-/")
        );
    }

    [TestCaseSource(nameof(FieldsDefaultedUntilReviewed))]
    public void SetProjectSetting_ReadSavedAsNotReviewed_ReadsTheClearedFieldAsParatextDefault(
        string field,
        string paratextDefault
    )
    {
        SaveNumberSettings(With(With(DefaultsNotReviewed, field, ""), "haveBeenReviewed", true));

        SaveNumberSettings(With(ReadNumberSettings()!.ToJsonString(), "haveBeenReviewed", false));

        var read = ReadNumberSettings()!;
        Assert.That(read[field]!.GetValue<string>(), Is.EqualTo(paratextDefault));
        Assert.That(read["haveBeenReviewed"]!.GetValue<bool>(), Is.False);
    }

    [Test]
    public void SetProjectSetting_NoThousandsSeparatorNotReviewed_ReadsEmpty()
    {
        SaveNumberSettings(With(DefaultsNotReviewed, "thousandsSeparator", ""));

        Assert.That(ReadNumberSettings()!["thousandsSeparator"]!.GetValue<string>(), Is.Empty);
    }

    // Each bad value is sent in DefaultsNotReviewed, which differs from EveryFieldChanged in every
    // field, so a save that wrote any field before refusing the bad one would show
    private static readonly object?[] ValuesParatextCannotStore =
    [
        new object?[] { "decimalPoint", "" },
        new object?[] { "decimalPoint", ".." },
        new object?[] { "thousandsSeparator", ", " },
        new object?[] { "grouping", "chinese" },
        new object?[] { "spaceBefore", "x" },
        new object?[] { "spaceBefore", "\n" },
        new object?[] { "spaceAfter", "  " },
        new object?[] { "ordinalType", "infix" },
        new object?[] { "medialPunctuation", null },
        new object?[] { "haveBeenReviewed", "T" },
        // A character Settings.xml can't hold, and control characters, a line break among them,
        // which Paratext reads back as nothing
        // Named, since the test runner drops a case whose name holds this character
        new TestCaseData("medialPunctuation", "-\u0001").SetArgDisplayNames(
            "medialPunctuation",
            "-U+0001"
        ),
        new object?[] { "decimalPoint", "\n" },
        // Named, since the test runner drops a case whose name holds this character
        new TestCaseData("decimalPoint", "\uFFFE").SetArgDisplayNames("decimalPoint", "U+FFFE"),
        new object?[] { "thousandsSeparator", "\r" },
        new object?[] { "initialPunctuation", "(\t" },
        new object?[] { "finalPunctuation", ")\u0085" },
        // Named, since the test runner drops a case whose name holds this character
        new TestCaseData("ordinals", "st\u001Fnd").SetArgDisplayNames("ordinals", "stU+001Fnd"),
    ];

    [TestCaseSource(nameof(ValuesParatextCannotStore))]
    public void SetProjectSetting_ValueParatextCannotStore_IsRefusedAndWritesNothing(
        string field,
        string? badValue
    )
    {
        SaveNumberSettings(EveryFieldChanged);
        var stored = StoredNumberSettings();

        Assert.That(
            () => SaveNumberSettings(With(DefaultsNotReviewed, field, badValue)),
            Throws.InstanceOf<InvalidDataException>().With.Message.Contains(field)
        );

        Assert.That(StoredNumberSettings(), Is.EquivalentTo(stored));
    }

    [Test]
    public void SetProjectSetting_FieldMissing_IsRefusedAndWritesNothing()
    {
        SaveNumberSettings(EveryFieldChanged);
        var stored = StoredNumberSettings();
        JsonObject settings = JsonNode.Parse(DefaultsNotReviewed)!.AsObject();
        settings.Remove("ordinals");

        Assert.That(
            () => SaveNumberSettings(settings.ToJsonString()),
            Throws.InstanceOf<InvalidDataException>()
        );

        Assert.That(StoredNumberSettings(), Is.EquivalentTo(stored));
    }

    // The spaces Paratext's Number settings window offers: em, en, simple, no-break, narrow
    // no-break, thin, hair and ideographic
    [TestCase("\u2003")]
    [TestCase("\u2002")]
    [TestCase(" ")]
    [TestCase("\u00A0")]
    [TestCase("\u202F")]
    [TestCase("\u2009")]
    [TestCase("\u200A")]
    [TestCase("\u3000")]
    public void SetProjectSetting_NamedSpace_ReadsBackOnEachSide(string space)
    {
        SaveNumberSettings(WithSpaces(space, space));

        AssertSameJson(ReadNumberSettings(), WithSpaces(space, space));
    }

    /// <summary>
    /// A space the window doesn't offer, here the four-per-em space, reads as stored, and a save
    /// of that read keeps it
    /// </summary>
    [Test]
    public void GetProjectSetting_SpaceTheWindowDoesNotOffer_ReadsAsStoredAndSavesBack()
    {
        _scrText.Settings.ParametersDictionary["NumberSpacing"] = "bothRequired";
        _scrText.Settings.ParametersDictionary["NumberSpaceBeforeChar"] = "\u2005";

        var read = ReadNumberSettings()!;
        Assert.That(read["spaceBefore"]!.GetValue<string>(), Is.EqualTo("\u2005"));

        Assert.That(SaveNumberSettings(With(read.ToJsonString(), "ordinals", "th")), Is.True);
        Assert.That(StoredNumberSettings()["NumberSpaceBeforeChar"], Is.EqualTo("\u2005"));
    }

    private List<(string eventType, object? eventParameters)> TakeSentEvents()
    {
        var events = new List<(string eventType, object? eventParameters)>();
        while (Client.SentEventCount > 0)
            events.Add(Client.NextSentEvent);
        return events;
    }

    [Test]
    public void SetProjectSetting_EveryFieldChanged_WritesSettingsXmlOnceAndSendsOneSettingUpdate()
    {
        int timesWrittenBefore = _scrText.TimesWrittenWithBackup("Settings.xml");
        TakeSentEvents();

        SaveNumberSettings(EveryFieldChanged);

        Assert.That(
            _scrText.TimesWrittenWithBackup("Settings.xml") - timesWrittenBefore,
            Is.EqualTo(1)
        );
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

    /// <summary>Only administrators change Number settings</summary>
    [Test]
    public void SetProjectSetting_NotAnAdministrator_IsRefusedAndWritesNothing()
    {
        using var scrText = new NonAdministratorScrText();
        ProjectDetails projectDetails = CreateProjectDetails(scrText);
        ParatextProjects.FakeAddProject(projectDetails, scrText);
        var provider = new DummyParatextProjectDataProvider(
            "numberSettingsNonAdministrator",
            Client,
            projectDetails,
            ParatextProjects
        );
        // The positive control: an administrator's save of the same value succeeds
        Assert.That(SaveNumberSettings(EveryFieldChanged), Is.True);

        Assert.That(
            () =>
                provider.SetProjectSetting(
                    ProjectSettingsNames.PB_NUMBER_SETTINGS,
                    JsonDocument.Parse(EveryFieldChanged).RootElement
                ),
            Throws.InstanceOf<UnauthorizedAccessException>()
        );

        Assert.That(
            scrText.Settings.ParametersDictionary.Keys.Where(key =>
                key.StartsWith("Number", StringComparison.Ordinal)
            ),
            Is.Empty
        );
    }

    [Test]
    public void SetProjectSetting_WhileAnAutomaticSendReceiveRuns_IsRefusedAndWritesNothing()
    {
        SaveNumberSettings(EveryFieldChanged);
        var stored = StoredNumberSettings();
        int timesWrittenBefore = _scrText.TimesWrittenWithBackup("Settings.xml");
        SendReceiveWriteLock.SetSyncing([_projectId]);

        Assert.That(
            () => SaveNumberSettings(DefaultsNotReviewed),
            Throws
                .InstanceOf<InvalidOperationException>()
                .With.Message.EndsWith(SendReceiveWriteLock.EditBlockedSentinel)
        );

        Assert.That(StoredNumberSettings(), Is.EquivalentTo(stored));
        Assert.That(
            _scrText.TimesWrittenWithBackup("Settings.xml"),
            Is.EqualTo(timesWrittenBefore)
        );
    }

    [Test]
    public void GetProjectSetting_OneNumberSettingByItsParatextName_ReadsTheStoredValue()
    {
        _scrText.Settings.ParametersDictionary["NumberMedialPunctuation"] = "- /";

        Assert.That(_provider.GetProjectSetting("NumberMedialPunctuation"), Is.EqualTo("- /"));
    }

    [Test]
    public void SetProjectSetting_OneNumberSettingByItsParatextName_StoresTheValueAsGiven()
    {
        _provider.SetProjectSetting("NumberMedialPunctuation", "- /");

        Assert.That(
            StoredNumberSettings(),
            Is.EquivalentTo(new Dictionary<string, string> { ["NumberMedialPunctuation"] = "- /" })
        );
    }

    /// <summary>
    /// Makes the test project a project of <paramref name="projectType"/> based on a new project
    /// that stores <paramref name="baseNumberSettings"/>
    /// </summary>
    private DummyScrText MakeProjectOfABaseWith(
        Enum<ProjectType> projectType,
        Dictionary<string, string> baseNumberSettings
    )
    {
        DummyScrText baseScrText = CreateDummyProject();
        foreach (var (key, value) in baseNumberSettings)
            baseScrText.Settings.ParametersDictionary[key] = value;
        ParatextProjects.FakeAddProject(CreateProjectDetails(baseScrText), baseScrText);
        _scrText.Settings.TranslationInfo = new TranslationInformation(projectType, baseScrText);
        return baseScrText;
    }

    private static readonly Dictionary<string, string> s_baseNumberSettings =
        new()
        {
            ["NumberMedialPunctuation"] = ":",
            ["NumberSpacing"] = "bothRequired",
            ["NumberSpaceBeforeChar"] = "\u2009",
            ["NumberSettingsHaveBeenReviewed"] = "T",
        };

    /// <summary>
    /// The Numbers check of a Study Bible Additions project uses its base project's settings, so a
    /// save there would store settings nothing uses
    /// </summary>
    [Test]
    public void SetProjectSetting_StudyBibleAdditions_IsRefusedAndWritesNothing()
    {
        using DummyScrText baseScrText = MakeProjectOfABaseWith(
            ProjectType.StudyBibleAdditions,
            s_baseNumberSettings
        );
        int timesWrittenBefore = _scrText.TimesWrittenWithBackup("Settings.xml");

        Assert.That(
            () => SaveNumberSettings(EveryFieldChanged),
            Throws
                .InstanceOf<InvalidOperationException>()
                .With.Message.EqualTo(NumberSettings.StudyBibleAdditionsRefusal)
        );

        Assert.That(StoredNumberSettings(), Is.Empty);
        Assert.That(
            _scrText.TimesWrittenWithBackup("Settings.xml"),
            Is.EqualTo(timesWrittenBefore)
        );
        Assert.That(
            ReadNumberSettings()!["medialPunctuation"]!.GetValue<string>(),
            Is.EqualTo(":"),
            "the project still reads its base project's Number settings"
        );
    }

    /// <summary>
    /// A Number setting a Study Bible Additions project stores itself, as Paratext 9 or a raw write
    /// can leave one, is not what its Numbers check uses, so a read gives the base project's
    /// </summary>
    [Test]
    public void GetProjectSetting_StudyBibleAdditionsStoringItsOwnKey_ReadsTheBaseProjectsSettings()
    {
        using DummyScrText baseScrText = MakeProjectOfABaseWith(
            ProjectType.StudyBibleAdditions,
            s_baseNumberSettings
        );
        _scrText.Settings.ParametersDictionary["NumberMedialPunctuation"] = "~";
        _scrText.Settings.ParametersDictionary["NumberDecimalPoint"] = ",";

        var read = ReadNumberSettings()!;

        Assert.That(read["medialPunctuation"]!.GetValue<string>(), Is.EqualTo(":"));
        Assert.That(read["decimalPoint"]!.GetValue<string>(), Is.EqualTo("."));
    }

    /// <summary>
    /// An auxiliary resource reads any setting it doesn't store from its base project, but its
    /// Numbers check uses its own settings
    /// </summary>
    [Test]
    public void SetProjectSetting_AuxiliaryResource_StoresEveryFieldSoNoneReadsFromTheBase()
    {
        using DummyScrText baseScrText = MakeProjectOfABaseWith(
            ProjectType.AuxiliaryResource,
            s_baseNumberSettings
        );
        // The positive control: before the save, the project reads its base's Number settings
        var before = ReadNumberSettings()!;
        Assert.That(before["medialPunctuation"]!.GetValue<string>(), Is.EqualTo(":"));
        Assert.That(before["spaceBefore"]!.GetValue<string>(), Is.EqualTo("\u2009"));

        string saved = With(
            With(With(DefaultsNotReviewed, "medialPunctuation", ""), "spaceBefore", "any"),
            "haveBeenReviewed",
            true
        );
        SaveNumberSettings(saved);

        AssertSameJson(ReadNumberSettings(), saved);
        Assert.That(
            StoredNumberSettings().Keys,
            Is.EquivalentTo(
                new[]
                {
                    "NumberDecimalPoint",
                    "NumberThousandsSeparator",
                    "HindiUrduNumberGrouping",
                    "NumberInitialPunctuation",
                    "NumberMedialPunctuation",
                    "NumberFinalPunctuation",
                    "NumberSpacing",
                    "NumberSpaceBeforeChar",
                    "NumberSpaceAfterChar",
                    "NumberOrdinalType",
                    "NumberOrdinals",
                    "NumberSettingsHaveBeenReviewed",
                }
            )
        );
        Assert.That(
            baseScrText.Settings.ParametersDictionary.Where(setting =>
                s_baseNumberSettings.ContainsKey(setting.Key)
            ),
            Is.EquivalentTo(s_baseNumberSettings),
            "the base project's own Number settings are left as they were"
        );
    }

    /// <summary>
    /// An auxiliary resource stores an emptied field even before review, so it reads as empty, not
    /// as the base project's or Paratext's default
    /// </summary>
    [Test]
    public void SetProjectSetting_AuxiliaryResourceNotReviewed_StoresAnEmptiedFieldAsEmpty()
    {
        using DummyScrText baseScrText = MakeProjectOfABaseWith(
            ProjectType.AuxiliaryResource,
            s_baseNumberSettings
        );

        SaveNumberSettings(With(DefaultsNotReviewed, "medialPunctuation", ""));

        Assert.That(StoredNumberSettings()["NumberMedialPunctuation"], Is.Empty);
        Assert.That(ReadNumberSettings()!["medialPunctuation"]!.GetValue<string>(), Is.Empty);
    }

    /// <summary>
    /// A daughter project has a base project but keeps its own settings, so an emptied field is
    /// left unstored there before review, as in any other project
    /// </summary>
    [Test]
    public void SetProjectSetting_DaughterOfABaseNotReviewed_LeavesAnEmptiedFieldUnstored()
    {
        using DummyScrText baseScrText = MakeProjectOfABaseWith(
            ProjectType.Daughter,
            s_baseNumberSettings
        );
        // The positive control: the project reads Paratext's defaults, not its base's settings
        Assert.That(
            ReadNumberSettings()!["medialPunctuation"]!.GetValue<string>(),
            Is.EqualTo("-/")
        );

        SaveNumberSettings(With(DefaultsNotReviewed, "medialPunctuation", ""));

        Assert.That(StoredNumberSettings(), Does.Not.ContainKey("NumberMedialPunctuation"));
        Assert.That(StoredNumberSettings(), Does.Not.ContainKey("NumberSpaceBeforeChar"));
        Assert.That(
            ReadNumberSettings()!["medialPunctuation"]!.GetValue<string>(),
            Is.EqualTo("-/")
        );
    }

    /// <summary><see cref="EveryFieldChanged"/> with other spaces</summary>
    private static string WithSpaces(string spaceBefore, string spaceAfter)
    {
        JsonNode settings = JsonNode.Parse(EveryFieldChanged)!;
        settings["spaceBefore"] = spaceBefore;
        settings["spaceAfter"] = spaceAfter;
        return settings.ToJsonString();
    }

    // Each case starts from a save that stored both space characters, so a key that should go is
    // seen to go
    [TestCase("any", "any", "bothRequired", null, null)]
    [TestCase("notAllowed", "any", "notBefore", null, null)]
    [TestCase("\u3000", "notAllowed", "notAfter", "\u3000", null)]
    [TestCase("notAllowed", "\u2003", "notBefore", null, "\u2003")]
    [TestCase("notAllowed", "notAllowed", "notRequired", null, null)]
    public void SetProjectSetting_Spaces_StoreWhichSidesNeedOneAndOnlyTheCharactersChosen(
        string spaceBefore,
        string spaceAfter,
        string storedSpacing,
        string? storedSpaceBeforeCharacter,
        string? storedSpaceAfterCharacter
    )
    {
        SaveNumberSettings(EveryFieldChanged);

        SaveNumberSettings(WithSpaces(spaceBefore, spaceAfter));

        var stored = StoredNumberSettings();
        Assert.Multiple(() =>
        {
            Assert.That(stored["NumberSpacing"], Is.EqualTo(storedSpacing));
            Assert.That(
                stored.GetValueOrDefault("NumberSpaceBeforeChar"),
                Is.EqualTo(storedSpaceBeforeCharacter)
            );
            Assert.That(
                stored.GetValueOrDefault("NumberSpaceAfterChar"),
                Is.EqualTo(storedSpaceAfterCharacter)
            );
            AssertSameJson(ReadNumberSettings(), WithSpaces(spaceBefore, spaceAfter));
        });
    }
}
