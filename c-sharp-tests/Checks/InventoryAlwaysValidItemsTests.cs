using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider.Checks;
using Paratext.Data;
using Paratext.Data.Checking;

namespace TestParanextDataProvider.Checks
{
    /// <summary>
    /// The items each inventory always counts as valid, whatever its lists say, read through the
    /// inventory data provider.
    /// </summary>
    [ExcludeFromCodeCoverage]
    internal class InventoryAlwaysValidItemsTests : PapiTestBase
    {
        private const string InventoryPrefix =
            "object:platformScripture.inventoryDataProvider-data";

        private ScrText _scrText = null!;
        private string _projectId = null!;

        [SetUp]
        public override async Task TestSetupAsync()
        {
            await base.TestSetupAsync();

            _scrText = CreateDummyProject();
            // ʔ/Ɂ is a pair Unicode doesn't make, and ch/Ch a pair of multigraphs
            _scrText.Language.CharacterStr = "a/A\nʔ/Ɂ\nch/Ch\nŋ";
            _scrText.Language.MedialPunctuation = "-";
            var details = CreateProjectDetails(_scrText);
            _projectId = details.Metadata.Id;
            ParatextProjects.FakeAddProject(details, _scrText);

            await new InventoryDataProvider(Client, ParatextProjects).RegisterDataProviderAsync();
        }

        [TearDown]
        public void TearDown()
        {
            _scrText?.Dispose();
        }

        private Task<List<string>?> GetAlwaysValidItemsAsync(string inventoryId) =>
            Client.SendRequestAsync<List<string>>(
                $"{InventoryPrefix}.getInventoryAlwaysValidItems",
                [
                    new InventoryAlwaysValidItemsSelector
                    {
                        ProjectId = _projectId,
                        InventoryId = inventoryId,
                    },
                ]
            );

        [Test]
        public async Task GetInventoryAlwaysValidItems_Characters_AreSpaceLineBreaksLettersAndWordMedialPunctuation()
        {
            var items = await GetAlwaysValidItemsAsync(CheckType.Character.InternalValue);

            Assert.That(
                items,
                Is.EqualTo(new[] { " ", "\r", "\n", "a", "A", "ʔ", "Ɂ", "ch", "Ch", "ŋ", "-" })
            );
        }

        [Test]
        public async Task GetInventoryAlwaysValidItems_Punctuation_AreWordMedialPunctuation()
        {
            var items = await GetAlwaysValidItemsAsync(CheckType.Punctuation.InternalValue);

            Assert.That(items, Is.EqualTo(new[] { "-" }));
        }

        [Test]
        public async Task GetInventoryAlwaysValidItems_EveryOtherInventory_IsEmpty()
        {
            var otherInventoryIds = InventoryFactory
                .GetAvailableInventoryIds()
                .Except([CheckType.Character.InternalValue, CheckType.Punctuation.InternalValue])
                .ToList();
            Assert.That(otherInventoryIds, Is.Not.Empty);

            foreach (string inventoryId in otherInventoryIds)
                Assert.That(await GetAlwaysValidItemsAsync(inventoryId), Is.Empty, inventoryId);
        }

        [Test]
        public void RegisterDataProvider_MarksOnlyTheAlwaysValidItemsReadExperimental()
        {
            var docs = Client.GetDocumentationFor(
                $"{InventoryPrefix}.getInventoryAlwaysValidItems"
            );
            Assert.That(docs?.Method.Experimental, Is.True);
            Assert.That(docs!.Method.Params.Select(p => p.Name), Is.EqualTo(new[] { "selector" }));

            var itemStatusDocs = Client.GetDocumentationFor(
                $"{InventoryPrefix}.getInventoryItemStatus"
            );
            Assert.That(itemStatusDocs?.Method.Experimental, Is.Not.True);
        }
    }
}
