using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider.NetworkObjects.Documentation;
using Paranext.DataProvider.Projects;

namespace TestParanextDataProvider.Projects;

[ExcludeFromCodeCoverage]
[TestFixture]
internal class ProjectLanguageChangesTests
{
    [Test]
    public async Task RegisterEventAsync_RegistersTheEventAsExperimental()
    {
        using var client = new DummyPapiClient();

        await ProjectLanguageChanges.RegisterEventAsync(client);

        var (requestType, requestContents) = client.NextSentRequest;
        Assert.Multiple(() =>
        {
            Assert.That(requestType, Is.EqualTo("network:registerEvent"));
            Assert.That(
                requestContents![0],
                Is.EqualTo("platformScripture.onDidChangeProjectLanguage")
            );
            Assert.That(
                ((OpenRpcSingleNotificationDocumentation)requestContents[1]!)
                    .Notification
                    .Experimental,
                Is.True
            );
        });
    }
}
