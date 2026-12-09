using System.Collections.Concurrent;
using System.Text.Json;
using Paranext.DataProvider.NetworkObjects;
using Paranext.DataProvider.NetworkObjects.Documentation;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Projects.SendReceive;
using Paratext.Checks;
using Paratext.Data.Checking;
using PtxUtils;
using SIL.Scripture;

namespace Paranext.DataProvider.Checks;

/// <summary>
/// This class is intended to be a singleton that registers a data provider on the PAPI network.
/// The data provider implements the ICheckRunner interface that is defined in TypeScript. See the
/// definition of ICheckRunner and its related types in TypeScript for more details.
/// </summary>
internal sealed class CheckRunner : NetworkObjects.DataProvider
{
    #region Consts and member variables

    private readonly Dictionary<string, CheckRunnerCheckDetails> _checkDetailsByCheckId =
        new()
        {
            { CheckType.Capitalization.InternalValue, new(CheckType.Capitalization) },
            { CheckType.ChapterVerse.InternalValue, new(CheckType.ChapterVerse) },
            { CheckType.Character.InternalValue, new(CheckType.Character) },
            { CheckType.Marker.InternalValue, new(CheckType.Marker) },
            { CheckType.MatchedPairs.InternalValue, new(CheckType.MatchedPairs) },
            { CheckType.Numbers.InternalValue, new(CheckType.Numbers) },
            {
                CheckType.ParagraphFinalPunctuation.InternalValue,
                new(CheckType.ParagraphFinalPunctuation)
            },
            { CheckType.Punctuation.InternalValue, new(CheckType.Punctuation) },
            { CheckType.Quotation.InternalValue, new(CheckType.Quotation) },
            { CheckType.QuotationTypes.InternalValue, new(CheckType.QuotationTypes) },
            { CheckType.QuotedText.InternalValue, new(CheckType.QuotedText) },
            { CheckType.Reference.InternalValue, new(CheckType.Reference) },
            { CheckType.RepeatedWord.InternalValue, new(CheckType.RepeatedWord) },
            { CheckType.Schema.InternalValue, new(CheckType.Schema) },
        };
    private readonly List<string> _allCheckIds;
    private readonly List<CheckRunnerCheckDetails> _allCheckDetails;
    private readonly ConcurrentDictionary<string, ErrorMessageDenials> _denialsByProjectId = new();
    private readonly ConcurrentDictionary<string, CheckJobStatus> _activeCheckJobsByJobId = new();
    private readonly ConcurrentQueue<string> _queuedCheckJobs = new();
    private readonly ConcurrentDictionary<
        (string CheckId, string ProjectId),
        string
    > _lastFullyLoggedFailureByCheck = new();
    private readonly CheckCache _checkCache;
    private readonly Func<string, ChecksDataSource, ScriptureCheckBase> _createCheck;
    private readonly object _runChecksLock = new();

    // Read access for tests that need to reach the runner's checks and jobs
    internal CheckCache CheckCache => _checkCache;
    internal IEnumerable<CheckJobStatus> ActiveJobs => _activeCheckJobsByJobId.Values;

    #endregion

    #region Constructor

    public CheckRunner(PapiClient papiClient, InventoryDataProvider inventoryDataProvider)
        : this(papiClient, inventoryDataProvider, CheckFactory.CreateCheck) { }

    /// <param name="createCheck">
    /// Creates and initializes the check for a check ID. Tests substitute checks that misbehave.
    /// </param>
    internal CheckRunner(
        PapiClient papiClient,
        InventoryDataProvider inventoryDataProvider,
        Func<string, ChecksDataSource, ScriptureCheckBase> createCheck
    )
        : base("dotNetCheckRunner", papiClient, NetworkObjectType.CHECK_RUNNER)
    {
        _createCheck = createCheck;
        _allCheckIds = _checkDetailsByCheckId.Keys.ToList();
        _allCheckDetails = _checkDetailsByCheckId.Values.ToList();
        _checkCache = new CheckCache(_allCheckIds, papiClient, createCheck);
    }

    #endregion

    #region DataProvider methods

    // Must provide all functions that are part of ICheckRunner in TS
    protected override List<(string functionName, Delegate function)> GetFunctions()
    {
        return
        [
            ("abandonCheckJob", AbandonCheckJob),
            ("allowCheckResult", AllowCheckResult),
            ("beginCheckJob", BeginCheckJob),
            ("denyCheckResult", DenyCheckResult),
            ("getAvailableChecks", GetAvailableChecks),
            ("retrieveCheckJobUpdate", RetrieveCheckJobUpdate),
            ("isCheckSetupForProject", IsCheckSetupForProject),
            ("lookUpCheckSetupStatus", LookUpCheckSetupStatus),
            ("stopCheckJob", StopCheckJob),
        ];
    }

    /// <summary>
    /// Marks only <c>lookUpCheckSetupStatus</c> experimental (<c>x-experimental: true</c>); the rest
    /// of the check runner contract is stable. Mirrors the <c>@experimental</c> tag on
    /// <c>CheckConfigurationProvider.lookUpCheckSetupStatus</c> in <c>platform-scripture.d.ts</c>.
    /// </summary>
    protected override NetworkObjectDocumentation GetNetworkObjectDocumentation() =>
        new()
        {
            Methods = new Dictionary<string, OpenRpcSingleMethodDocumentation>
            {
                ["lookUpCheckSetupStatus"] = ExperimentalMethodDocumentation.Create(
                    "Whether a check is ready to run on a project, needs setup first, or does not apply to it.",
                    [
                        ExperimentalMethodDocumentation.Param(
                            "checkId",
                            "ID of the check.",
                            "string"
                        ),
                        ExperimentalMethodDocumentation.Param(
                            "projectId",
                            "ID of the project.",
                            "string"
                        ),
                    ],
                    ExperimentalMethodDocumentation.ResultOf(
                        "object",
                        "CheckSetupState: { status, reason? }"
                    )
                ),
            },
        };

    protected override Task StartDataProviderAsync()
    {
        return Task.CompletedTask;
    }

    #endregion

    #region CheckRunner methods

    private List<CheckRunnerCheckDetails> GetAvailableChecks(JsonElement _ignore)
    {
        return _allCheckDetails;
    }

    internal string BeginCheckJob(CheckJobScope jobScope)
    {
        var job = new CheckJobStatus(jobScope);
        _activeCheckJobsByJobId[job.JobId] = job;
        _queuedCheckJobs.Enqueue(job.JobId);
        ThreadingUtils.RunTask(Task.Run(ProcessQueuedCheckJobs), "Process queued check jobs");
        return job.JobId;
    }

    // Default timeout should match CHECK_STOP_DEFAULT_TIMEOUT_MS in check.model.ts
    private bool StopCheckJob(string jobId, int? timeoutMs = 2000)
    {
        var job =
            (_activeCheckJobsByJobId.TryGetValue(jobId, out var x) ? x : null)
            ?? throw new KeyNotFoundException($"No active check job with ID {jobId} (stop)");
        job.StopRequested = true;
        if (_queuedCheckJobs.Contains(jobId) || job.Status != CheckJobStatus.Running)
            return true;
        // Poll until the job stops or the timeout expires
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        while (stopwatch.ElapsedMilliseconds < timeoutMs.GetValueOrDefault())
        {
            if (job.Status != CheckJobStatus.Running)
                return true;
            Thread.Sleep(100);
        }
        return job.Status != CheckJobStatus.Running;
    }

    private void AbandonCheckJob(string jobId)
    {
        var job =
            (_activeCheckJobsByJobId.TryGetValue(jobId, out var x) ? x : null)
            ?? throw new KeyNotFoundException($"No active check job with ID {jobId} (abandon)");
        job.StopRequested = true;
        if (!_activeCheckJobsByJobId.TryRemove(jobId, out _))
            Console.WriteLine($"Failed to remove check job {jobId} from active jobs");
    }

    internal CheckJobStatusReport RetrieveCheckJobUpdate(string jobId, int maxResultsToInclude)
    {
        var job =
            (_activeCheckJobsByJobId.TryGetValue(jobId, out var x) ? x : null)
            ?? throw new KeyNotFoundException($"No active check job with ID {jobId} (update)");
        return job.GenerateStatusReport(maxResultsToInclude);
    }

    internal CheckSetupState LookUpCheckSetupStatus(string checkId, string projectId)
    {
        ArgumentException.ThrowIfNullOrEmpty(checkId);
        ArgumentException.ThrowIfNullOrEmpty(projectId);

        var scrText = LocalParatextProjects.GetParatextProject(projectId);
        scrText.ThrowIfOpenBlocked();
        var dataSource = new ChecksDataSource(scrText);
        ScriptureCheckBase check;
        // Creating the check initializes it, which can save the project's settings
        // TODO(PT-4971): wait for the sync to end instead of refusing, as Paratext 9 does
        using (SendReceiveWriteLock.EnterWrite(projectId))
            check = _createCheck(checkId, dataSource);
        return CheckSetupStatusLookup.Lookup(checkId, check, scrText);
    }

    // A check that does not apply to the project counts as set up: the project has made its choice.
    internal bool IsCheckSetupForProject(string checkId, string projectId) =>
        LookUpCheckSetupStatus(checkId, projectId).Status != CheckSetupStatus.SetupRequired;

    private bool DenyCheckResult(
        string checkId,
        string checkResultType,
        string projectId,
        VerseRef vRef,
        string itemText,
        string? _checkResultUniqueId
    )
    {
        // Bracket the whole mutation in a write scope — denials.Save() below persists the
        // error-message denials into the project folder. Rejects (fail-fast) while an automatic
        // Send/Receive is syncing this project, and keeps the sync's drain waiting until this
        // mutation completes. Inert in public core — see SendReceiveWriteLock.
        using var _ = SendReceiveWriteLock.EnterWrite(projectId);
        // GetCheck refuses only when it builds the data source, so a check cached before the project
        // became one Platform.Bible can't open (its type changed in settings or by Send/Receive)
        // would get through without this.
        LocalParatextProjects.GetParatextProject(projectId).ThrowIfOpenBlocked();

        var check = _checkCache.GetCheckInWriteScope(checkId, projectId);
        var denials = GetOrCreateDenials(projectId);
        denials.AddDenial(new Enum<MessageId>(checkResultType), vRef, null, itemText);
        denials.Save();
        check.AccessResults(vRef.BookNum, recorder => recorder.PostProcessResults(denials));
        return true;
    }

    private bool AllowCheckResult(
        string checkId,
        string checkResultType,
        string projectId,
        VerseRef vRef,
        string itemText,
        string? _checkResultUniqueId
    )
    {
        // Bracket the whole mutation in a write scope — denials.Save() below persists the
        // error-message denials into the project folder. Rejects (fail-fast) while an automatic
        // Send/Receive is syncing this project, and keeps the sync's drain waiting until this
        // mutation completes. Inert in public core — see SendReceiveWriteLock.
        using var _ = SendReceiveWriteLock.EnterWrite(projectId);
        // As in DenyCheckResult: covers a check cached before the project became unopenable.
        LocalParatextProjects.GetParatextProject(projectId).ThrowIfOpenBlocked();

        var check = _checkCache.GetCheckInWriteScope(checkId, projectId);
        var denials = GetOrCreateDenials(projectId);
        denials.RemoveDenial(new Enum<MessageId>(checkResultType), vRef, null, itemText);
        denials.Save();
        check.AccessResults(vRef.BookNum, recorder => recorder.PostProcessResults(denials));
        return true;
    }

    private void ProcessQueuedCheckJobs()
    {
        lock (_runChecksLock)
        {
            while (_queuedCheckJobs.TryDequeue(out var jobId))
            {
                ProcessCheckJob(jobId);
            }
        }
    }

    private void ProcessCheckJob(string jobId)
    {
        // It might have been cancelled/abandoned while in the queue
        if (!_activeCheckJobsByJobId.TryGetValue(jobId, out var job))
            return;

        // Don't start a job that has been requested to stop
        if (job.StopRequested)
        {
            job.Status = CheckJobStatus.Stopped;
            return;
        }

        // This should never happen, but just in case
        if (job.Status != CheckJobStatus.Queued)
        {
            Console.WriteLine($"Check job {jobId} is not queued. Skipping.");
            return;
        }

        ErrorMessageDenials denials = GetOrCreateDenials(job.JobScope.InputRanges[0].ProjectId);

        job.Status = CheckJobStatus.Running;
        job.PercentComplete = 0;
        job.StartTimeUtc = DateTime.UtcNow;

        double itemsToComplete = job.JobScope.InputRanges.Length * job.JobScope.CheckIds.Length;
        var completedItems = 0;
        void AdvanceProgress() => job.PercentComplete = 100 * ++completedItems / itemsToComplete;

        // Adds the check's results for the range to the job, unless they are not ready
        bool TryCollectResults(CheckForProject check, InputRange range)
        {
            var collected = false;
            check.AccessResults(
                range.Start.BookNum,
                recorder =>
                {
                    if (!recorder.ResultsReady)
                        return;
                    job.AllResults.AddRange(recorder.GetResultsInRange(range));
                    collected = true;
                }
            );
            return collected;
        }

        // Computed once per job and check: cheap, and settings changes apply from the next job on
        var setupStatesByCheckAndProject = new Dictionary<(string, string), CheckSetupState?>();
        CheckSetupState? SetupStateFor(string checkId, string projectId)
        {
            if (!setupStatesByCheckAndProject.TryGetValue((checkId, projectId), out var state))
            {
                try
                {
                    state = LookUpCheckSetupStatus(checkId, projectId);
                }
                catch (Exception)
                {
                    // Not known to be not applicable: the creation path below records the failure
                    state = null;
                }
                setupStatesByCheckAndProject[(checkId, projectId)] = state;
            }
            return state;
        }

        try
        {
            var checkIdsToRun = new List<string>();
            foreach (var range in job.JobScope.InputRanges)
            {
                checkIdsToRun.Clear();
                foreach (var checkId in job.JobScope.CheckIds)
                {
                    if (job.StopRequested)
                        break;

                    if (
                        CheckSetupStatusLookup.CanBeNotApplicable(checkId)
                        && SetupStateFor(checkId, range.ProjectId)?.Status
                            == CheckSetupStatus.NotApplicable
                    )
                    {
                        AdvanceProgress();
                        continue;
                    }

                    CheckForProject check;
                    try
                    {
                        check = _checkCache.GetCheck(checkId, range.ProjectId);
                    }
                    catch (ProjectOpenBlockedException)
                    {
                        // No check can run on this project, so the job fails with the reason
                        throw;
                    }
                    catch (Exception ex)
                    {
                        // A check that cannot be created must not end the job
                        RecordCheckFailure(job, checkId, range.ProjectId, ex);
                        AdvanceProgress();
                        continue;
                    }

                    if (check.SettingsChanged)
                        check.ClearResults();

                    bool areResultsCached = false;
                    check.AccessResults(
                        range.Start.BookNum,
                        recorder =>
                        {
                            areResultsCached = recorder.ResultsReady;
                            if (areResultsCached)
                            {
                                job.AllResults.AddRange(recorder.GetResultsInRange(range));
                                AdvanceProgress();
                            }
                        }
                    );
                    if (!areResultsCached)
                        checkIdsToRun.Add(checkId);
                }

                if (job.StopRequested)
                    break;

                if (checkIdsToRun.Count == 0)
                    continue;

                var failedCheckIds = RunChecksAndRecordFailures(job, range, checkIdsToRun, denials);

                // An edit to the book clears its results in the background (the TextChanged
                // handler in CheckCache). That can land after a check ran and before its results
                // are read here: one edit clears the book for every check of the project. Once
                // that clear has reached a check, a check that ran on text read before the edit is
                // not marked ready either. These checks run once more, together, so the job still
                // delivers their results. If another edit leaves them not ready again, they are
                // left out of this job with a log line and no error: each edit tells consumers to
                // run their checks again.
                var clearedCheckIds = new List<string>();
                foreach (var checkId in checkIdsToRun)
                {
                    if (
                        failedCheckIds.Contains(checkId)
                        || TryCollectResults(_checkCache.GetCheck(checkId, range.ProjectId), range)
                    )
                        AdvanceProgress();
                    else
                        clearedCheckIds.Add(checkId);
                }

                if (clearedCheckIds.Count == 0)
                    continue;
                // Best effort: a job abandoned because of the edit should not hold up the one
                // replacing it. The Checks panel waits a second before abandoning a job after an
                // edit, so the re-run usually goes ahead, and its results are cached for the job
                // that replaces this one.
                if (job.StopRequested)
                    break;

                var rerunFailedCheckIds = RunChecksAndRecordFailures(
                    job,
                    range,
                    clearedCheckIds,
                    denials
                );
                foreach (var checkId in clearedCheckIds)
                {
                    if (
                        !rerunFailedCheckIds.Contains(checkId)
                        && !TryCollectResults(_checkCache.GetCheck(checkId, range.ProjectId), range)
                    )
                        Console.WriteLine(
                            $"Check {checkId} on project {range.ProjectId} was left out of job "
                                + $"{jobId}: an edit cleared its results for book "
                                + $"{range.Start.BookNum} again while it ran"
                        );
                    AdvanceProgress();
                }
            }

            job.Status = job.StopRequested ? CheckJobStatus.Stopped : CheckJobStatus.Completed;
        }
        catch (Exception ex)
        {
            job.Status = CheckJobStatus.Errored;
            job.Error = ex.Message;
        }
        finally
        {
            job.EndTimeUtc = DateTime.UtcNow;
            // Avoid problems with floating point precision
            job.PercentComplete = Math.Round(job.PercentComplete, 0);
        }
    }

    /// <summary>
    /// Runs the checks on the range, records each failure on the job, and returns the IDs of the
    /// checks that failed.
    /// </summary>
    private HashSet<string> RunChecksAndRecordFailures(
        CheckJobStatus job,
        InputRange range,
        IReadOnlyCollection<string> checkIds,
        ErrorMessageDenials denials
    )
    {
        var failedCheckIds = new HashSet<string>();
        foreach (
            var (failedCheckId, exception) in _checkCache.RunChecksForProject(
                range,
                checkIds,
                denials
            )
        )
        {
            RecordCheckFailure(job, failedCheckId, range.ProjectId, exception);
            failedCheckIds.Add(failedCheckId);
        }
        return failedCheckIds;
    }

    /// <summary>
    /// Reports a check failure on the job. The job logs a failure once per check and message,
    /// since a check that fails in one book usually fails the same way in every book. The full
    /// exception is logged only when its message differs from the last one logged in full for this
    /// check and project, since a check that cannot run on a project fails the same way in every
    /// job until its settings change. Otherwise one short line is logged.
    /// </summary>
    private void RecordCheckFailure(
        CheckJobStatus job,
        string checkId,
        string projectId,
        Exception ex
    )
    {
        if (!job.AddCheckError(new CheckJobError(checkId, ex.Message)))
            return;

        // A check whose message varies from book to book logs in full in every job. Jobs run one
        // at a time, so there is no race between the read and the write.
        var key = (checkId, projectId);
        if (
            _lastFullyLoggedFailureByCheck.TryGetValue(key, out var lastMessage)
            && lastMessage == ex.Message
        )
        {
            Console.WriteLine(
                $"Check {checkId} still cannot run on project {projectId}: {ex.Message} "
                    + "(full error logged earlier)"
            );
            return;
        }

        _lastFullyLoggedFailureByCheck[key] = ex.Message;
        Console.WriteLine($"Check {checkId} could not run on project {projectId}: {ex}");
    }

    private ErrorMessageDenials GetOrCreateDenials(string projectId)
    {
        return _denialsByProjectId.GetOrAdd(
            projectId,
            id => ErrorMessageDenials.Get(LocalParatextProjects.GetParatextProject(id))
        );
    }

    #endregion
}
