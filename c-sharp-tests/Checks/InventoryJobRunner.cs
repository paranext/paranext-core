using System.Diagnostics;
using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider.Checks;

namespace TestParanextDataProvider.Checks;

/// <summary>Runs itemized inventory jobs the way a caller of the data provider does.</summary>
[ExcludeFromCodeCoverage]
internal static class InventoryJobRunner
{
    /// <summary>Runs a job that should complete, and returns everything it found.</summary>
    public static List<ItemizedInventoryItem> RunJob(
        this InventoryDataProvider provider,
        ItemizedInventoryJobScope scope
    )
    {
        var (report, results) = provider.RunJobToAnyEnd(scope);
        Assert.That(
            report.Status,
            Is.EqualTo(ItemizedInventoryJobStatus.Completed),
            report.Error ?? "no error given"
        );
        return results;
    }

    /// <summary>Runs a job until it ends, whether or not it completes.</summary>
    public static (
        ItemizedInventoryJobStatusReport Final,
        List<ItemizedInventoryItem> Results
    ) RunJobToAnyEnd(this InventoryDataProvider provider, ItemizedInventoryJobScope scope)
    {
        string jobId = provider.BeginItemizedInventoryJob(scope);
        var results = new List<ItemizedInventoryItem>();
        var stopwatch = Stopwatch.StartNew();
        while (stopwatch.Elapsed < TimeSpan.FromSeconds(60))
        {
            var report = provider.RetrieveItemizedInventoryJobUpdate(jobId, 10_000);
            results.AddRange(report.NextResults ?? []);
            // A job can end with results still waiting, so it is done only once none are left
            if (
                report.Status != ItemizedInventoryJobStatus.Running
                && results.Count == report.TotalResultsCount
            )
            {
                provider.AbandonItemizedInventoryJob(jobId);
                return (report, results);
            }
            if (report.NextResults == null)
                Thread.Sleep(5);
        }
        throw new TimeoutException($"Inventory job {jobId} did not finish within 60 seconds");
    }
}
