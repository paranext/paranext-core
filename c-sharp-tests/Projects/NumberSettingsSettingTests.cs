using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Text.Json.Nodes;
using Paranext.DataProvider.JsonUtils;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Services;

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
    private DummyParatextProjectDataProvider _provider = null!;

    [SetUp]
    public override async Task TestSetupAsync()
    {
        await base.TestSetupAsync();

        _scrText = CreateDummyProject();
        ProjectDetails projectDetails = CreateProjectDetails(_scrText);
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
        _scrText?.Dispose();
    }

    /// <summary>The setting as the TypeScript side receives it</summary>
    private JsonNode? ReadNumberSettings() =>
        JsonSerializer.SerializeToNode(
            _provider.GetProjectSetting(ProjectSettingsNames.PB_NUMBER_SETTINGS),
            SerializationOptions.CreateSerializationOptions()
        );

    private static void AssertSameJson(JsonNode? actual, string expectedJson) =>
        Assert.That(
            JsonNode.DeepEquals(actual, JsonNode.Parse(expectedJson)),
            Is.True,
            $"Expected {expectedJson}\nbut was {actual?.ToJsonString()}"
        );

    // Paratext's defaults, as its Number settings window shows them on a project nobody has set up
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
}
