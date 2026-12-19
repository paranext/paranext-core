using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Xml.Linq;
using Paranext.DataProvider.Checks;
using Paranext.DataProvider.Projects.SendReceive;
using TestParanextDataProvider.Projects;

namespace TestParanextDataProvider.Checks;

/// <summary>
/// The Punctuation inventory window saves each status change as a keyed
/// <c>setInventoryItemStatus</c> request. It lands in the lists the Punctuation check and
/// Paratext 9 read, <c>ValidPunctuation</c> and <c>InvalidPunctuation</c>. Runs against an
/// on-disk copy of the bundled sample project.
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class PunctuationInventoryItemStatusTests
{
    private const string InventoryPrefix = "object:platformScripture.inventoryDataProvider-data";

    // The sample project's lists don't mention this item
    private const string Item = "@";

    private SampleProjectInTempDir? _sample;

    [SetUp]
    public void SetUp() => SendReceiveWriteLock.ResetForTests();

    [TearDown]
    public void TearDown()
    {
        SendReceiveWriteLock.ResetForTests();
        _sample?.Dispose();
        _sample = null;
    }

    private async Task<SampleProjectInTempDir> InstallSampleWithInventoryDataProviderAsync()
    {
        _sample = SampleProjectInTempDir.Install();
        var inventoryDataProvider = new InventoryDataProvider(
            _sample.Client,
            _sample.LocalProjects
        );
        await inventoryDataProvider.RegisterDataProviderAsync();
        return _sample;
    }

    private InventoryItemStatusSelector Selector(string? key = Item) =>
        new()
        {
            ProjectId = _sample!.ProjectId,
            InventoryId = "Punctuation",
            Key = key,
        };

    private Task<bool> SetStatusAsync(string status) =>
        _sample!.Client.SendRequestAsync<bool>(
            $"{InventoryPrefix}.setInventoryItemStatus",
            [Selector(), JsonDocument.Parse(status).RootElement]
        )!;

    private async Task<List<InventoryItemStatus>> GetStatusAsync() =>
        (
            await _sample!.Client.SendRequestAsync<List<InventoryItemStatus>>(
                $"{InventoryPrefix}.getInventoryItemStatus",
                [Selector()]
            )
        )!;

    private HashSet<string> ReadSavedItems(string name) =>
        [
            .. (
                XDocument
                    .Load(Path.Join(_sample!.ProjectFolder, "Settings.xml"))
                    .Root!.Element(name)
                    ?.Value ?? ""
            ).Split(' ', StringSplitOptions.RemoveEmptyEntries),
        ];

    [Test]
    public async Task SetInventoryItemStatus_KeyedTrue_ApprovesTheItemInParatext9sList()
    {
        await InstallSampleWithInventoryDataProviderAsync();

        Assert.That(await SetStatusAsync("true"), Is.True);

        var statuses = await GetStatusAsync();
        Assert.Multiple(() =>
        {
            Assert.That(ReadSavedItems("ValidPunctuation"), Does.Contain(Item));
            Assert.That(ReadSavedItems("InvalidPunctuation"), Does.Not.Contain(Item));
            Assert.That(
                statuses.Select(status => (status.Key, status.IsValid)),
                Is.EqualTo(new[] { (Item, true) })
            );
        });
    }

    [Test]
    public async Task SetInventoryItemStatus_KeyedFalse_DeniesTheItemInParatext9sList()
    {
        await InstallSampleWithInventoryDataProviderAsync();
        await SetStatusAsync("true");

        Assert.That(await SetStatusAsync("false"), Is.True);

        var statuses = await GetStatusAsync();
        Assert.Multiple(() =>
        {
            Assert.That(ReadSavedItems("InvalidPunctuation"), Does.Contain(Item));
            Assert.That(ReadSavedItems("ValidPunctuation"), Does.Not.Contain(Item));
            Assert.That(
                statuses.Select(status => (status.Key, status.IsValid)),
                Is.EqualTo(new[] { (Item, false) })
            );
        });
    }

    [Test]
    public async Task SetInventoryItemStatus_KeyedNull_RemovesTheItemFromParatext9sLists()
    {
        await InstallSampleWithInventoryDataProviderAsync();
        await SetStatusAsync("false");

        Assert.That(await SetStatusAsync("null"), Is.True);

        var statuses = await GetStatusAsync();
        Assert.Multiple(() =>
        {
            Assert.That(ReadSavedItems("ValidPunctuation"), Does.Not.Contain(Item));
            Assert.That(ReadSavedItems("InvalidPunctuation"), Does.Not.Contain(Item));
            Assert.That(statuses, Is.Empty);
        });
    }
}
