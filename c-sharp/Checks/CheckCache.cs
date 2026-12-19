using System.Collections.Concurrent;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Projects.SendReceive;
using Paratext.Checks;
using Paratext.Data.Checking;
using Paratext.Data.ProjectFileAccess;

namespace Paranext.DataProvider.Checks;

/// <summary>
/// A cache of checks (executable code, input data, and results) for all Paratext projects.
/// This ensures that there is only one instance of each check per project.
/// Also, this automatically clears check results when project text or settings change.
/// <br/>
/// Check results are cached because running checks can be time-consuming, and we expect the UI
/// to frequently request check results for the same project and check multiple times.
/// </summary>
internal sealed class CheckCache
{
    // See platform-scripture.d.ts for the TypeScript definition
    private const string INVALIDATE_CHECK_RESULTS =
        "command:platformScripture.invalidateCheckResults";

    private readonly ConcurrentDictionary<string, ChecksDataSource> _dataSourcesByProjectId = [];
    private readonly ConcurrentDictionary<
        (string checkId, string projectId),
        CheckForProject
    > _checksByIds = [];
    private readonly List<string> _allCheckIds;
    private readonly PapiClient _papiClient;

    private readonly Func<string, ChecksDataSource, ScriptureCheckBase> _createCheck;

    public CheckCache(
        List<string> allCheckIds,
        PapiClient papiClient,
        Func<string, ChecksDataSource, ScriptureCheckBase>? createCheck = null
    )
    {
        _allCheckIds = allCheckIds;
        _papiClient = papiClient;
        _createCheck = createCheck ?? CheckFactory.CreateCheck;

        // When inventory data is changed, there is no way from the ScrText or Settings objects
        // to be notified of the change. So we have to listen for file changes in the project
        // directory and rerun checks for the project if the inventory data changes.
        ProjectFileManager.FileChanged += (scrText, relFilePath, changeType) =>
        {
            if (!relFilePath.Contains("SETTINGS.XML", StringComparison.InvariantCultureIgnoreCase))
                return;

            // Read the id directly rather than building the whole (now display-enriched)
            // ProjectDetails just to pull one field on every Settings.xml change; this is
            // exactly what ProjectMetadata.Id holds (see ScrTextExtensions.GetProjectDetails).
            var projectId = scrText.Guid.ToString().ToUpperInvariant();
            ThreadingUtils.RunTask(
                Task.Run(async () =>
                {
                    MarkSettingsChanged(projectId);
                    await NotifyCheckResultsInvalidatedAsync(projectId);
                }),
                "Project settings file changed - clear check results for project"
            );
        };

        // A save of the project's language changes its letters, and so what the checks do. Marked
        // before the save returns, so the next run reloads.
        ProjectLanguageChanges.LanguageChanged += projectId =>
        {
            MarkSettingsChanged(projectId);
            ThreadingUtils.RunTask(
                Task.Run(() => NotifyCheckResultsInvalidatedAsync(projectId)),
                "Project language changed - clear check results for project"
            );
        };
    }

    /// <summary>
    /// Marks every check of the project so it reloads its settings and clears its results before
    /// its next run
    /// </summary>
    private void MarkSettingsChanged(string projectId)
    {
        foreach (
            var check in _checksByIds
                .Where((kvp) => kvp.Key.projectId == projectId)
                .Select((kvp) => kvp.Value)
        )
        {
            check.SettingsChanged = true;
        }
    }

    /// <summary>Tells the front end that all check results for the project are invalid</summary>
    private async Task NotifyCheckResultsInvalidatedAsync(string projectId)
    {
        try
        {
            await _papiClient.SendRequestAsync<CheckResultsInvalidated>(
                INVALIDATE_CHECK_RESULTS,
                [new CheckResultsInvalidated(_allCheckIds, projectId, null)]
            );
        }
        catch (Exception ex)
        {
            Console.WriteLine(
                $"Error calling {INVALIDATE_CHECK_RESULTS} for {projectId}: {ex.Message}"
            );
        }
    }

    /// <summary>
    /// Returns the project's check, creating it if needed. Creating initializes the check, which
    /// can save the project's settings (see
    /// <see cref="InventoryFactory.CreateInventoryInItsOwnWriteScope"/>), so a check that is not
    /// cached yet is created inside its own write scope and is refused while a Send/Receive of the
    /// project is armed. A cached check is returned either way. A caller that already holds the
    /// project's write scope uses <see cref="GetCheckInWriteScope"/> instead.
    /// </summary>
    public CheckForProject GetCheck(string checkId, string projectId) =>
        GetOrCreateCheck(checkId, projectId, enterWriteScope: true);

    /// <summary>
    /// <see cref="GetCheck"/> for a caller that already holds the project's write scope, which
    /// therefore covers creating the check.
    /// </summary>
    public CheckForProject GetCheckInWriteScope(string checkId, string projectId) =>
        GetOrCreateCheck(checkId, projectId, enterWriteScope: false);

    private CheckForProject GetOrCreateCheck(string checkId, string projectId, bool enterWriteScope)
    {
        return _checksByIds.GetOrAdd(
            (checkId, projectId),
            _ =>
            {
                var dataSource = GetChecksDataSource(projectId);
                // TODO(PT-4971): wait for the sync to end instead of refusing, as Paratext 9 does
                using IDisposable? writeScope = enterWriteScope
                    ? SendReceiveWriteLock.EnterWrite(projectId)
                    : null;
                return new CheckForProject(_createCheck(checkId, dataSource), checkId, projectId);
            }
        );
    }

    /// <returns>
    /// The checks that threw, each with its exception. The other checks still ran and have results.
    /// </returns>
    public List<(string CheckId, Exception Exception)> RunChecksForProject(
        InputRange range,
        IEnumerable<string> checkIds,
        ErrorMessageDenials denials
    )
    {
        var projectId = range.ProjectId;
        var bookNum = range.Start.BookNum;

        // A check that cannot be created or that throws must not cost the other checks their
        // results. Its recorder is left not ready, so the next job runs it again.
        var failures = new List<(string CheckId, Exception Exception)>();
        var checksToRun = new List<(string checkId, CheckForProject check)>();
        CheckDataFormat neededDataFormat = 0;
        foreach (var checkId in checkIds)
        {
            try
            {
                var check = GetCheck(checkId, projectId);
                neededDataFormat |= check.Check.NeededFormat;
                checksToRun.Add((checkId, check));
            }
            catch (Exception ex)
            {
                failures.Add((checkId, ex));
            }
        }

        // Read before the text, so an edit whose clear reaches a check before that check ends is
        // noticed. A clear that arrives late for an edit made before this read drops results that
        // were computed on the edited text, which costs one more run of that check.
        var editCountsBeforeTextRead = checksToRun
            .Select(item => item.check.GetEditCount(bookNum))
            .ToList();

        // Text has to be tokenized for the checks before the checks can run.
        // "GetText" will tokenize the text for checks to use
        // "0" chapter number means all chapters
        var dataSource = GetChecksDataSource(projectId);
        dataSource.GetText(bookNum, 0, neededDataFormat);

        for (var i = 0; i < checksToRun.Count; i++)
        {
            var (checkId, check) = checksToRun[i];
            try
            {
                if (check.SettingsChanged)
                {
                    // Cleared before Initialize so a settings change that lands during Initialize
                    // is not lost. A failed Initialize leaves the flag set so the next job retries.
                    check.SettingsChanged = false;
                    try
                    {
                        // Initializing can save the project's settings, as creating a check can
                        // TODO(PT-4971): wait for the sync to end instead of refusing, as Paratext 9 does
                        using (SendReceiveWriteLock.EnterWrite(projectId))
                            check.Check.Initialize(dataSource);
                        check.ClearResults();
                    }
                    catch
                    {
                        check.SettingsChanged = true;
                        throw;
                    }
                }
                check.Run(dataSource, bookNum, denials, editCountsBeforeTextRead[i]);
            }
            catch (Exception ex)
            {
                failures.Add((checkId, ex));
            }
        }
        return failures;
    }

    private ChecksDataSource GetChecksDataSource(string projectId)
    {
        return _dataSourcesByProjectId.GetOrAdd(
            projectId,
            id =>
            {
                var scrText = LocalParatextProjects.GetParatextProject(id);
                scrText.ThrowIfOpenBlocked();
                var dataSource = new ChecksDataSource(scrText);

                dataSource.ScrText.TextChanged += (sender, args) =>
                {
                    ThreadingUtils.RunTask(
                        Task.Run(async () =>
                        {
                            foreach (
                                var check in _checksByIds
                                    .Where((kvp) => kvp.Key.projectId == projectId)
                                    .Select((kvp) => kvp.Value)
                            )
                            {
                                check.ClearResultsForBook(args.BookNum);
                            }
                            // Notify the front end that all check results for this project are invalid
                            try
                            {
                                await _papiClient.SendRequestAsync<CheckResultsInvalidated>(
                                    INVALIDATE_CHECK_RESULTS,
                                    [
                                        new CheckResultsInvalidated(
                                            _allCheckIds,
                                            projectId,
                                            dataSource.ScrText.BookNames[args.BookNum].BookCode
                                        ),
                                    ]
                                );
                            }
                            catch (Exception ex)
                            {
                                Console.WriteLine(
                                    $"Error calling {INVALIDATE_CHECK_RESULTS} for {projectId}: {ex.Message}"
                                );
                            }
                        }),
                        "Text changed - clear check results for book"
                    );
                };
                return dataSource;
            }
        );
    }
}
