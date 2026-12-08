import papi, { DataProviderEngine, dataProviders, logger } from '@papi/backend';
import {
  DataProviderUpdateInstructions,
  ExtensionDataScope,
  IDisposableDataProvider,
} from '@papi/core';
import { SerializedVerseRef } from '@sillsdev/scripture';
import type { ProjectDataProviderInterfaces } from 'papi-shared-types';
import {
  AsyncVariable,
  DATA_LOSS,
  getErrorMessage,
  isPlatformError,
  Mutex,
  MutexMap,
  newGuid,
  newPlatformError,
  PlatformError,
  UnsubscriberAsync,
  UnsubscriberAsyncList,
} from 'platform-bible-utils';
import {
  Check,
  CheckCreatorFunction,
  CheckDetails,
  CheckDetailsWithCheckId,
  CheckJobRunner,
  CheckJobScope,
  CheckJobStatusReport,
  CheckResultClassifier,
  CheckRunResult,
  CheckRunnerCheckDetails,
  CheckRunnerDataTypes,
  ICheckHostingService,
  ICheckRunner,
  CheckConfigurationProvider,
  CheckJobError,
  CheckSetupState,
} from 'platform-scripture';
import { addCheckError } from './check-aggregator.utils';
import {
  CHECK_RUNNER_NETWORK_OBJECT_TYPE,
  CHECK_STOP_DEFAULT_TIMEOUT_MS,
  LOOK_UP_CHECK_SETUP_STATUS_METHOD_DOCUMENTATION,
} from './check.model';
import { DENIED_RESULTS_UNREADABLE_SENTINEL } from './denied-results-unreadable';
import { PersistedCheckRunResults } from './persisted-check-run-result.model';

/** Details about a check that include a way to create the check */
type CheckDetailsWithCreator = CheckDetailsWithCheckId & {
  /** Function used to create an instance of a check */
  createFunction: CheckCreatorFunction;
};

// This lives outside the engine because the register and unregister functions also need to do so
const registeredChecksById = new Map<string, CheckDetailsWithCreator>();

type CheckRunnerPdps = {
  usfmBookPdp: ProjectDataProviderInterfaces['platformScripture.USFM_Book'];
  basePdp: ProjectDataProviderInterfaces['platform.base'];
};

const deniedDataScope: ExtensionDataScope = {
  extensionName: 'platform-scripture',
  dataQualifier: 'deniedResultsList',
};

function newDeniedResultsUnreadableError(projectId: string, cause: unknown): PlatformError {
  return newPlatformError(
    `Denied check results for project ${projectId} cannot be read: ${getErrorMessage(cause)} ${DENIED_RESULTS_UNREADABLE_SENTINEL}`,
    DATA_LOSS,
  );
}

/** This represents the internal state of a check job that is running within this ICheckRunner. */
type CheckJob = Omit<CheckJobStatusReport, 'nextResults' | 'totalExecutionTimeMs'> & {
  jobScope: CheckJobScope;
  promise: Promise<void>;
  results: CheckRunResult[];
  startTime: number;
  endTime?: number;
  stopRequested: boolean;
  checkErrors: CheckJobError[];
};

class CheckRunnerEngine
  extends DataProviderEngine<CheckRunnerDataTypes>
  implements CheckJobRunner, CheckResultClassifier, CheckConfigurationProvider
{
  #deniedCheckResultsByProjectId = new Map<string, PersistedCheckRunResults>();
  #jobs = new Map<string, CheckJob>();
  #mutexesPerCheck = new MutexMap();
  #subscribedProjects = new Map<string, CheckRunnerPdps>();

  // #region Checks

  // getAvailableChecks doesn't use instance state but cannot be static because it implements the
  // DataProviderEngine<CheckRunnerDataTypes> type
  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  async getAvailableChecks(): Promise<CheckRunnerCheckDetails[]> {
    // Copy over check details to return
    const checks = new Map<string, CheckRunnerCheckDetails>();
    registeredChecksById.forEach((checkDetails, registeredCheckId) => {
      if (!checkDetails) return;
      checks.set(registeredCheckId, {
        checkId: checkDetails.checkId,
        checkName: checkDetails.checkName,
        checkDescription: checkDetails.checkDescription,
      });
    });

    return [...checks.values()];
  }

  // setAvailableChecks doesn't use instance state but cannot be static because it implements the
  // DataProviderEngine<CheckRunnerDataTypes> contract
  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  async setAvailableChecks(): Promise<DataProviderUpdateInstructions<CheckRunnerDataTypes>> {
    throw new Error('setAvailableChecks disabled - use enableCheck and disableCheck');
  }

  // #endregion

  // #region Results

  async denyCheckResult(
    _checkId: string,
    checkResultType: string,
    projectId: string,
    verseRef: SerializedVerseRef,
    itemText: string,
    checkResultUniqueId?: string,
  ): Promise<boolean> {
    const deniedResults = await this.loadDeniedResults(projectId);
    const retVal = deniedResults.addResult({
      checkResultType,
      verseRef,
      itemText,
      checkResultUniqueId,
    });
    if (retVal) await this.saveDeniedResults(projectId);
    return retVal;
  }

  async allowCheckResult(
    _checkId: string,
    checkResultType: string,
    projectId: string,
    verseRef: SerializedVerseRef,
    itemText: string,
    checkResultUniqueId?: string,
  ): Promise<boolean> {
    const deniedResults = await this.loadDeniedResults(projectId);
    const retVal = deniedResults.removeResult({
      checkResultType,
      verseRef,
      itemText,
      checkResultUniqueId,
    });
    if (retVal) await this.saveDeniedResults(projectId);
    return retVal;
  }

  async loadDeniedResults(projectId: string): Promise<PersistedCheckRunResults> {
    let deniedResults = this.#deniedCheckResultsByProjectId.get(projectId);
    if (!deniedResults) {
      deniedResults = await this.#readDeniedResults(projectId);
      this.#deniedCheckResultsByProjectId.set(projectId, deniedResults);
    }
    return deniedResults;
  }

  async saveDeniedResults(projectId: string): Promise<void> {
    const deniedResults = this.#deniedCheckResultsByProjectId.get(projectId);
    if (!deniedResults) return;
    const data = deniedResults.serialize();
    await this.#subscribedProjects.get(projectId)?.basePdp.setExtensionData(deniedDataScope, data);
  }

  // #endregion

  // #region Check Configuration Provider

  // Checks hosted in the extension host have no setup concept, so every one counts as set up. This
  // doesn't use instance state but cannot be static because it implements the
  // CheckConfigurationProvider interface
  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  async isCheckSetupForProject(
    // Parameters are required by the interface but unused since every check is set up.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _checkId: string,
    // Second parameter also required by the interface but unused since every check is set up.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _projectId: string,
  ): Promise<boolean> {
    return true;
  }

  // Checks hosted in the extension host have no setup concept, so every one is ready. This doesn't
  // use instance state but cannot be static because it implements the CheckConfigurationProvider
  // interface
  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  async lookUpCheckSetupStatus(
    // Parameters are required by the interface but unused since every check is ready.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _checkId: string,
    // Second parameter also required by the interface but unused since every check is ready.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _projectId: string,
  ): Promise<CheckSetupState> {
    return { status: 'ready' };
  }

  // #endregion

  // #region Jobs

  async beginCheckJob(jobScope: CheckJobScope): Promise<string> {
    if (jobScope.inputRanges.length === 0 || jobScope.checkIds.length === 0)
      throw new Error('At least 1 input range and 1 check ID are required to begin a check job');

    const jobId = newGuid();
    const job: CheckJob = {
      jobId,
      jobScope,
      status: 'queued',
      percentComplete: 0,
      results: [],
      totalResultsCount: 0,
      stopRequested: false,
      checkErrors: [],
      startTime: performance.now(),
      promise: Promise.resolve(),
    };
    this.#jobs.set(jobId, job);
    job.promise = this.#processCheckJob(job);
    return jobId;
  }

  async stopCheckJob(
    jobId: string,
    timeoutMs: number = CHECK_STOP_DEFAULT_TIMEOUT_MS,
  ): Promise<boolean> {
    const job = this.#jobs.get(jobId);
    if (!job) throw new Error(`Job with ID ${jobId} not found`);
    job.stopRequested = true;
    const stopCheckAsyncVariable = new AsyncVariable<void>('Stop check', timeoutMs);
    // Wait for the check job to stop in an IIFE, resolving the async variable when done
    (async () => {
      await job.promise;
      stopCheckAsyncVariable.resolveToValue(undefined);
    })();

    try {
      // Wait for the check job to stop or the timeout to be hit, whichever comes first
      await stopCheckAsyncVariable.promise;
      return true;
    } catch (error) {
      logger.warn(
        `Check job ${jobId} did not stop gracefully within ${timeoutMs}ms: ${getErrorMessage(error)}`,
      );
      return false;
    }
  }

  async abandonCheckJob(jobId: string): Promise<void> {
    const job = this.#jobs.get(jobId);
    if (!job) throw new Error(`Job with ID ${jobId} not found`);
    job.stopRequested = true;
    this.#jobs.delete(jobId);
  }

  async retrieveCheckJobUpdate(
    jobId: string,
    maxResultsToInclude: number,
  ): Promise<CheckJobStatusReport> {
    const job = this.#jobs.get(jobId);
    if (!job) throw new Error(`Job with ID ${jobId} not found`);
    return {
      jobId: job.jobId,
      status: job.status,
      percentComplete: job.percentComplete,
      totalResultsCount: job.totalResultsCount,
      nextResults: job.results.splice(0, maxResultsToInclude),
      error: job.error,
      checkErrors: job.checkErrors.length > 0 ? [...job.checkErrors] : undefined,
      totalExecutionTimeMs: (job.endTime ?? performance.now()) - job.startTime,
    };
  }

  /**
   * Reads a project's denied results from its PDP. A list that cannot be decoded (`DATA_LOSS`) or
   * parsed rejects with `DATA_LOSS` and {@link DENIED_RESULTS_UNREADABLE_SENTINEL}, so it is never
   * mistaken for an empty list and overwritten.
   *
   * @param projectId Project whose denied results to read
   */
  async #readDeniedResults(projectId: string): Promise<PersistedCheckRunResults> {
    let serializedResults: string | undefined;
    try {
      serializedResults = await this.#subscribedProjects
        .get(projectId)
        ?.basePdp.getExtensionData(deniedDataScope);
    } catch (error) {
      if (!isPlatformError(error) || error.code !== DATA_LOSS) throw error;
      throw newDeniedResultsUnreadableError(projectId, error);
    }
    try {
      return new PersistedCheckRunResults(serializedResults);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      throw newDeniedResultsUnreadableError(projectId, error);
    }
  }

  /**
   * Loads a project's denied results for a check job, or returns `undefined` when the stored list
   * is corrupt, so the job's results go out unmarked instead of failing every check on every run.
   * Any other failure may clear up on a rerun, so it fails the check as usual. See
   * adr-extension-data-is-strict-utf-8.
   *
   * @param projectId Project whose denied results to load
   * @param unreadableProjectIds Projects whose list this job already found corrupt. The runner
   *   neither reads nor logs them again. `projectId` is added when its list is corrupt.
   */
  async #loadDeniedResultsForJob(
    projectId: string,
    unreadableProjectIds: Set<string>,
  ): Promise<PersistedCheckRunResults | undefined> {
    if (unreadableProjectIds.has(projectId)) return undefined;
    try {
      return await this.loadDeniedResults(projectId);
    } catch (error) {
      if (!isPlatformError(error) || error.code !== DATA_LOSS) throw error;
      unreadableProjectIds.add(projectId);
      logger.warn(`${getErrorMessage(error)}. None are marked denied for this check job.`);
      return undefined;
    }
  }

  async #processCheckJob(job: CheckJob): Promise<void> {
    job.status = 'running';
    let stepsCompleted = 0;
    let totalSteps = 1;

    // Function to safely increment steps completed counter
    const incrementStepsCompleted = () => {
      stepsCompleted += 1;
    };
    const projectsWithUnreadableDeniedResults = new Set<string>();

    try {
      totalSteps = job.jobScope.checkIds.length * job.jobScope.inputRanges.length;

      // We need to run each check asynchronously for each range
      /* eslint-disable no-await-in-loop */
      for (let onCheck = 0; onCheck < job.jobScope.checkIds.length; onCheck++) {
        const checkId = job.jobScope.checkIds[onCheck];
        if (job.stopRequested) return;

        const checkDetails = registeredChecksById.get(checkId);
        if (!checkDetails) {
          addCheckError(job.checkErrors, {
            checkId,
            message: `Check with ID ${checkId} is not registered and cannot be run`,
          });
          stepsCompleted += job.jobScope.inputRanges.length;
          // Skipping to the next check keeps the loop flat; wrapping the rest in an else would nest it
          // eslint-disable-next-line no-continue
          continue;
        }

        // Get mutex for this check so that only one job can run it at a time
        const mutex = this.#mutexesPerCheck.get(checkId);

        // Run the check within the mutex
        await mutex.runExclusive(async () => {
          if (job.stopRequested) return;

          for (let onRange = 0; onRange < job.jobScope.inputRanges.length; onRange++) {
            const range = job.jobScope.inputRanges[onRange];

            // Ensure we have the pdps we need for the project. A project whose data cannot be read
            // fails the whole job on purpose: every check on it would fail the same way.
            if (!this.#subscribedProjects.has(range.projectId)) {
              const usfmBookPdp = await papi.projectDataProviders.get(
                'platformScripture.USFM_Book',
                range.projectId,
              );
              if (!usfmBookPdp) throw new Error(`Could not get USFM for ${range.projectId}`);
              const basePdp = await papi.projectDataProviders.get('platform.base', range.projectId);
              if (!basePdp)
                throw new Error(
                  `Project ${range.projectId} does not have a platform.base PDP, which is required to run checks`,
                );
              this.#subscribedProjects.set(range.projectId, {
                usfmBookPdp,
                basePdp,
              });
            }

            if (job.stopRequested) return;

            let check: Check | undefined;
            try {
              check = await checkDetails.createFunction();
              if (!check)
                throw new Error(`Check with ID ${checkId} could not be created and cannot be run`);
              const initializationErrors = await check.initialize(range.projectId);
              if (initializationErrors.length > 0) throw new Error(initializationErrors.join('; '));

              const results = await check.getCheckResults(range);
              const deniedResults = await this.#loadDeniedResultsForJob(
                range.projectId,
                projectsWithUnreadableDeniedResults,
              );
              results.forEach((result) => {
                result.checkId = checkId;
                if (deniedResults?.containsResult(result)) result.isDenied = true;
              });
              job.results.push(...results);
              job.totalResultsCount += results.length;
              incrementStepsCompleted();
            } catch (error) {
              // Logged once per check and message in a job, like the job's own list of check errors
              if (addCheckError(job.checkErrors, { checkId, message: getErrorMessage(error) }))
                logger.warn(
                  `Check ${checkId} could not run on project ${range.projectId}: ${
                    error instanceof Error && error.stack ? error.stack : getErrorMessage(error)
                  }`,
                );
              incrementStepsCompleted();
            } finally {
              // A check that fails to clean up has still produced its results, so the failure is
              // logged rather than recorded as a check error or allowed to fail the job
              try {
                if (check) await check.dispose();
              } catch (disposeError) {
                logger.warn(
                  `Check ${checkId} failed to dispose after running: ${getErrorMessage(disposeError)}`,
                );
              }
            }
          }
        });
      }
      /* eslint-enable no-await-in-loop */

      // At this point we finished all checks in all ranges
      job.status = 'completed';
    } catch (error) {
      job.status = 'errored';
      job.error = getErrorMessage(error);
    } finally {
      if (job.stopRequested && job.status === 'running') job.status = 'stopped';
      job.endTime = job.endTime ?? performance.now();
      job.percentComplete =
        stepsCompleted === totalSteps ? 100 : (stepsCompleted / totalSteps) * 100;
    }
  }

  // #endregion
}

// #region Allow extensions to register checks with this check runner

let dataProvider: IDisposableDataProvider<ICheckRunner>;
const checkRunnerEngine = new CheckRunnerEngine();
const registrationLock = new Mutex();

/** Unregister a type of check that had been previously registered using {@link registerCheck} */
const unregisterCheck = async (checkId: string): Promise<boolean> => {
  let succeeded: boolean = false;

  // Make sure we aren't registering and unregistering checks at the same time
  await registrationLock.runExclusive(async () => {
    if (!registeredChecksById.has(checkId)) {
      logger.debug(`Trying to unregister checkId '${checkId}' that wasn't registered`);
      return;
    }
    registeredChecksById.delete(checkId);
    logger.info(`Check unregistered: ${checkId}`);
    succeeded = true;
  });

  await initialize();
  checkRunnerEngine.notifyUpdate('AvailableChecks');
  return succeeded;
};

/** Register a new type of check to run on the platform */
const registerCheck = async (
  checkDetails: CheckDetails,
  createCheck: CheckCreatorFunction,
): Promise<UnsubscriberAsync> => {
  const checkId = `registered-${checkDetails.checkName}-${checkDetails.checkDescription}`;

  // Make sure we aren't registering and unregistering checks at the same time
  await registrationLock.runExclusive(async () => {
    if (registeredChecksById.has(checkId))
      throw new Error(`Check already registered with ID ${checkId}`);
    registeredChecksById.set(checkId, {
      ...checkDetails,
      checkId,
      createFunction: createCheck,
    });
    logger.info(
      `Check registered: ${checkId} (${JSON.stringify(checkDetails)}, ${typeof createCheck}})`,
    );
  });

  await initialize();
  checkRunnerEngine.notifyUpdate('AvailableChecks');
  return () => {
    return unregisterCheck(checkId);
  };
};

// #endregion

// #region Initialize the check runner

let initializationPromise: Promise<void> | undefined;
const unsubscribers = new UnsubscriberAsyncList();
async function initialize(): Promise<void> {
  if (!initializationPromise) {
    initializationPromise = new Promise<void>((resolve, reject) => {
      const executor = async () => {
        try {
          dataProvider = await dataProviders.registerEngine(
            'platformScripture.extensionHostCheckRunner',
            checkRunnerEngine,
            CHECK_RUNNER_NETWORK_OBJECT_TYPE,
            undefined,
            { methods: [LOOK_UP_CHECK_SETUP_STATUS_METHOD_DOCUMENTATION] },
          );
          unsubscribers.add(dataProvider.dispose);
          unsubscribers.add(
            await papi.commands.registerCommand('platformScripture.registerCheck', registerCheck, {
              method: {
                summary: 'Register a new check to run on the platform',
                description:
                  'This will only run properly within the extension host. Do not call this from the websocket. Instead implement a check runner.',
                params: [],
                result: {
                  name: 'return value',
                  schema: {},
                },
              },
            }),
          );
          resolve();
        } catch (error) {
          reject(error);
        }
      };
      executor();
    });
  }
  return initializationPromise;
}

// #endregion

export const checkHostingService: ICheckHostingService = {
  initialize,
  dispose: async () => unsubscribers.runAllUnsubscribers(),
  getCheckRunner: async () => {
    await initialize();
    return dataProvider;
  },
};

export default checkHostingService;
