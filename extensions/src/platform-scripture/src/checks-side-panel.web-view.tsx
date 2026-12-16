import { WebViewProps } from '@papi/core';
import papi, { logger, network } from '@papi/frontend';
import {
  useData,
  useDataProvider,
  useLocalizedStrings,
  useWebViewController,
} from '@papi/frontend/react';
import { Canon, SerializedVerseRef } from '@sillsdev/scripture';
import { useEvent, usePromise } from 'platform-bible-react';
import { ProjectSelectorOpenTab } from 'platform-bible-react/experimental';
import {
  deepEqual,
  getChaptersForBook,
  getErrorMessage,
  isPlatformError,
  LAST_SCR_BOOK_NUM,
  Mutex,
  normalizeProjectId,
} from 'platform-bible-utils';
import {
  CheckInputRange,
  CheckJobScope,
  CheckJobStatusReport,
  CheckResultsInvalidated,
  CheckRunResult,
} from 'platform-scripture';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { projectNamesFromMetadata } from './project-names.util';
import {
  CheckScopes,
  defaultCheckRunnerCheckDetails,
  ProjectOption,
  shouldRefreshChecksInfo,
} from './checks-side-panel.utils';
import { callControllerSafely } from './find/find.utils';
import { CHECK_RESULTS_INVALIDATED_EVENT } from './checks/check.model';
import {
  ChecksSidePanel,
  ChecksSidePanelProject,
  CHECKS_SIDE_PANEL_STRING_KEYS,
} from './checks/checks-side-panel/checks-side-panel.component';
import { useOpenProjectTabs } from './hooks/use-open-project-tabs';
import { useProjectRecencyMap } from './hooks/use-project-recency-map';
import { getProjectOpenBlockedReasonKeyFromResult } from './project-open-blocked.util';
import { isSyncEditBlockedError, notifySyncEditBlocked } from './sync-edit-blocked.util';
import { isDeniedResultsUnreadableError } from './checks/denied-results-unreadable';
import { notifyDeniedResultsUnreadable } from './denied-results-unreadable.util';
import { useProjectOpenBlockedMessage } from './hooks/use-project-open-blocked-message';
import { SCRIPTURE_EDITOR_WEBVIEW_TYPE } from './scripture-editor-web-view-type.const';
import { useChecksInfo } from './use-checks-info.hook';

/**
 * Web-view types that should count as "open" project tabs for the picker's "Open Tabs" grouping.
 * Mirrors `manage-books.web-view.tsx`: only the scripture editor binds a project to a scroll group
 * in a user-meaningful way. Without this filter, every project-bound web view (including the checks
 * side panel itself) would falsely mark a project as open.
 */
const SCRIPTURE_EDITOR_WEB_VIEW_TYPES = new Set<string>([SCRIPTURE_EDITOR_WEBVIEW_TYPE]);

const defaultJobStatusReport: CheckJobStatusReport = {
  jobId: '',
  // Initializing to "completed" so that nothing tries to process this report any further (e.g., poll)
  // "completed" is the only terminal status that doesn't imply something unusual happened
  status: 'completed',
  percentComplete: 0,
  totalResultsCount: 0,
  nextResults: [],
  totalExecutionTimeMs: 0,
};

const defaultCheckResults: CheckRunResult[] = [];

const RESULTS_PAGE_SIZE = 500;

const aggregatorMutex = new Mutex();

global.webViewComponent = function ChecksSidePanelWebView({
  projectId,
  updateWebViewDefinition,
  useWebViewScrollGroupScrRef,
  useWebViewState,
}: WebViewProps) {
  const [scrRef, setScrRef, ,] = useWebViewScrollGroupScrRef();
  const [selectedCheckTypeIds, setSelectedCheckTypeIds] = useWebViewState<string[]>(
    'selectedCheckTypes',
    [],
  );
  const [scope, setScope] = useWebViewState<CheckScopes>('checkScope', CheckScopes.Chapter);
  const [activeRanges, setActiveRanges] = useState<CheckInputRange[]>(() => []);
  const [activeJobStatusReport, setActiveJobStatusReport] =
    useState<CheckJobStatusReport>(defaultJobStatusReport);
  const activeJobIdRef = useRef<string | undefined>(undefined);
  const [forceNewCheckRun, setForceNewCheckRun] = useState(1);
  const [checksInfoRefreshKey, setChecksInfoRefreshKey] = useState(0);
  const [checkResults, setCheckResults] = useState<CheckRunResult[]>(() => defaultCheckResults);
  const checkResultsRef = useRef<CheckRunResult[]>(checkResults);
  /** The result id the editor was last asked to select, so a late failure knows if it is stale. */
  const lastSelectRequestIdRef = useRef<string | undefined>(undefined);
  const [isResultLoadingCancelled, setIsResultLoadingCancelled] = useState(false);
  const [localizedStrings] = useLocalizedStrings(
    useMemo(() => [...CHECKS_SIDE_PANEL_STRING_KEYS], []),
  );
  const [availableChecks, , isLoadingAvailableChecks] = useData(
    'platformScripture.checkAggregator',
  ).AvailableChecks(
    undefined,
    useMemo(() => [defaultCheckRunnerCheckDetails], []),
  );
  const checkAggregator = useDataProvider('platformScripture.checkAggregator');
  // Recency input the built-in `lastUsed` grouping reads as its "recently used" presence flag.
  const recencyMap = useProjectRecencyMap('ChecksSidePanelWebView');

  // Project data loading
  const [projectIdsAndNames]: [{ [projectId: string]: ProjectOption }, boolean] = usePromise(
    useCallback(async () => {
      const projectDict: { [projectId: string]: ProjectOption } = {};

      // Fetch only scripture projects metadata - those with Scripture or Paratext interfaces
      const allMetadata = await papi.projectLookup.getMetadataForAllProjects({
        includeProjectInterfaces: ['Scripture', 'Paratext'],
      });

      // Every name this panel shows comes off the metadata already fetched above, so there is no
      // per-project read left to await.
      allMetadata.forEach((metadata) => {
        if (metadata.unsupportedReason) return;
        projectDict[metadata.id] = projectNamesFromMetadata(metadata);
      });

      return projectDict;
    }, []),
    useMemo(() => ({}), []),
  );

  const [editorWebViewId] = useWebViewState<string | undefined>('editorWebViewId', undefined);

  const editorWebViewController = useWebViewController(
    SCRIPTURE_EDITOR_WEBVIEW_TYPE,
    editorWebViewId,
  );

  const invalidateTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pollingTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const isMountedRef = useRef(false);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // #region Calculating the active ranges

  const checkInputRange: CheckInputRange = useMemo(() => {
    // Default is chapter
    const defaultScrRef: SerializedVerseRef = {
      book: scrRef.book,
      chapterNum: scrRef.chapterNum,
      verseNum: 1,
    };
    const start = { ...defaultScrRef };
    const end = { ...defaultScrRef };

    if (scope === CheckScopes.Book) {
      start.chapterNum = 1;
      end.chapterNum = getChaptersForBook(Canon.bookIdToNumber(scrRef.book));
    }

    return {
      projectId: projectId ?? '',
      start,
      end,
    };
  }, [projectId, scope, scrRef]);

  const getInputRangesForScopeAll = useCallback((): CheckInputRange[] => {
    return Array.from({ length: LAST_SCR_BOOK_NUM }, (_, bookIndex) => {
      const start = { book: Canon.bookNumberToId(bookIndex + 1), chapterNum: 1, verseNum: 1 };
      const end = {
        book: Canon.bookNumberToId(bookIndex + 1),
        chapterNum: getChaptersForBook(bookIndex + 1),
        verseNum: 1,
      };
      return {
        projectId: projectId ?? '',
        start,
        end,
      };
    });
  }, [projectId]);

  const previousProjectId = useRef<string | undefined>(undefined);
  const previousScope = useRef<CheckScopes>(undefined);
  const previousScrRef = useRef<SerializedVerseRef>(scrRef);

  // Effect to determine if the range used by the check job has changed
  useEffect(() => {
    // If the scope hasn't changed, determine if the scrRef change actually affects the ranges
    if (
      previousProjectId.current === checkInputRange.projectId &&
      previousScope.current === scope
    ) {
      // For "All" scope, scrRef changes do not impact the ranges; avoid resetting them
      if (scope === CheckScopes.All) return;
      // For "Book" scope, only changes to the book matter
      if (scope === CheckScopes.Book && previousScrRef.current.book === scrRef.book) return;
      // For "Chapter" scope, changes to the book and chapter matter
      if (
        scope === CheckScopes.Chapter &&
        previousScrRef.current.book === scrRef.book &&
        previousScrRef.current.chapterNum === scrRef.chapterNum
      )
        return;
    }

    previousProjectId.current = checkInputRange.projectId;
    previousScope.current = scope;
    previousScrRef.current = scrRef;
    setActiveRanges(scope === CheckScopes.All ? getInputRangesForScopeAll() : [checkInputRange]);
  }, [checkInputRange, getInputRangesForScopeAll, scope, scrRef]);

  // #endregion

  // #region Safe wrappers for checkAggregator to prevent race conditions with stale jobs

  const beginNewCheckJob = useCallback(
    async (jobScope: CheckJobScope) => {
      try {
        return await aggregatorMutex.runExclusive(async () => {
          if (!checkAggregator || !isMountedRef.current) return;

          try {
            const newJobId = await checkAggregator.beginCheckJob(jobScope);
            logger.debug(`Started new check job with ID ${newJobId}`);
            activeJobIdRef.current = newJobId;
            if (!isMountedRef.current) return;
            setActiveJobStatusReport({
              ...defaultJobStatusReport,
              jobId: newJobId,
              status: 'queued',
            });
          } catch (error) {
            logger.error(`Error starting check job: ${getErrorMessage(error)}`);
            if (!isMountedRef.current) return;
            setActiveJobStatusReport(defaultJobStatusReport);
          }
        });
      } catch (error) {
        logger.error(`Error acquiring mutex to begin check job: ${getErrorMessage(error)}`);
      }
    },
    [checkAggregator],
  );

  // This doesn't check if isMountedRef.current is true because it doesn't update React state
  const stopActiveJob = useCallback(async () => {
    try {
      return await aggregatorMutex.runExclusive(async () => {
        if (!checkAggregator || !activeJobIdRef.current) return false;

        const jobId = activeJobIdRef.current;
        try {
          const retVal = await checkAggregator.stopCheckJob(jobId);
          logger.debug(`Stopped check job ID ${jobId}`);
          return retVal;
        } catch (error) {
          logger.error(`Error stopping check job ${jobId}: ${getErrorMessage(error)}`);
          return false;
        }
      });
    } catch (error) {
      logger.error(`Error acquiring mutex to stop check job: ${getErrorMessage(error)}`);
      return false;
    }
  }, [checkAggregator]);

  // This doesn't check if isMountedRef.current is true because it doesn't update React state
  const abandonActiveJob = useCallback(async () => {
    try {
      return await aggregatorMutex.runExclusive(async () => {
        if (!checkAggregator) return;

        const jobId = activeJobIdRef.current;
        if (!jobId) return;

        try {
          // Invalidate the active job and cancel scheduled polls before abandoning to minimize race windows
          activeJobIdRef.current = undefined;
          if (pollingTimeoutRef.current) {
            clearTimeout(pollingTimeoutRef.current);
            pollingTimeoutRef.current = undefined;
          }

          await checkAggregator.abandonCheckJob(jobId);
          logger.debug(`Abandoned check job ID ${jobId}`);
        } catch (error) {
          logger.error(`Error abandoning check job: ${getErrorMessage(error)}`);
        }
      });
    } catch (error) {
      logger.error(`Error acquiring mutex to abandon check job: ${getErrorMessage(error)}`);
    }
  }, [checkAggregator]);

  const retrieveActiveJobUpdate = useCallback(async (): Promise<
    CheckJobStatusReport | undefined
  > => {
    try {
      return await aggregatorMutex.runExclusive(async () => {
        if (!checkAggregator || !activeJobIdRef.current || !isMountedRef.current) return undefined;

        try {
          const update = await checkAggregator.retrieveCheckJobUpdate(
            activeJobIdRef.current,
            RESULTS_PAGE_SIZE,
          );
          if (!isMountedRef.current) return undefined;
          if (update) setActiveJobStatusReport(update);
          return update;
        } catch (error) {
          logger.error(`Error retrieving check job update: ${getErrorMessage(error)}`);
          return undefined;
        }
      });
    } catch (error) {
      logger.error(`Error acquiring mutex to retrieve check job update: ${getErrorMessage(error)}`);
      return undefined;
    }
  }, [checkAggregator]);

  // #endregion

  // #region Starting a new check job

  // Effect to start a new check job when configuration or project data changes
  useEffect(() => {
    const startNewJob = async () => {
      // Abandon the existing job before starting a new one
      await abandonActiveJob();
      if (!isMountedRef.current) return;
      setActiveJobStatusReport(defaultJobStatusReport);
      setCheckResults(defaultCheckResults);
      setIsResultLoadingCancelled(false);

      // If nothing is configured to check, don't start a new job
      const jobScope: CheckJobScope = {
        checkIds: [...selectedCheckTypeIds],
        inputRanges: activeRanges,
      };
      if (jobScope.checkIds.length === 0 || jobScope.inputRanges.length === 0) return;

      // Start a new job
      await beginNewCheckJob(jobScope);
    };

    startNewJob();
  }, [abandonActiveJob, activeRanges, beginNewCheckJob, forceNewCheckRun, selectedCheckTypeIds]);

  // #endregion

  // #region Managing a check job after it has started

  // Keep the ref up to date with the current checkResults
  useEffect(() => {
    checkResultsRef.current = checkResults;
  }, [checkResults]);

  // Effect to poll for updates on the active job
  useEffect(() => {
    if (!checkAggregator || !activeJobIdRef.current || isResultLoadingCancelled) return;

    const { status, totalResultsCount } = activeJobStatusReport;

    // Start polling if job is active or complete but we haven't loaded all results yet
    const needsPolling =
      status === 'queued' ||
      status === 'running' ||
      ((status === 'completed' || status === 'stopped') &&
        checkResultsRef.current.length < totalResultsCount);
    if (!needsPolling) return;

    let isEffectCleanedUp = false;
    let currentResultsCount = checkResultsRef.current.length;

    const pollForUpdates = async () => {
      try {
        if (isEffectCleanedUp || isResultLoadingCancelled) return;

        const update = await retrieveActiveJobUpdate();
        if (!update || isEffectCleanedUp) return;

        // Add any new results to the results list
        if (update.nextResults && update.nextResults.length > 0) {
          setCheckResults((existingResults) => {
            const newResults = [...(existingResults || []), ...(update.nextResults || [])];
            currentResultsCount = newResults.length;
            return newResults;
          });
        }

        // Determine if we should continue polling (default is not to poll again)
        let pollDelay = -1;
        if (update.status === 'running' || update.status === 'queued') {
          // Checks are still running, so give them some time before polling again
          pollDelay = 250;
        } else if (currentResultsCount < update.totalResultsCount) {
          // Checks are finished but we have more results to load, so only wait a short time
          pollDelay = 25;
        }

        if (pollDelay >= 0 && !isEffectCleanedUp)
          pollingTimeoutRef.current = setTimeout(pollForUpdates, pollDelay);
      } catch (error) {
        logger.debug(`Failed to retrieve check job update: ${getErrorMessage(error)}`);
      }
    };

    // Start polling immediately
    pollForUpdates();

    return () => {
      isEffectCleanedUp = true;
      if (pollingTimeoutRef.current) {
        clearTimeout(pollingTimeoutRef.current);
        pollingTimeoutRef.current = undefined;
      }
    };
    // Only trigger on activeJobStatusReport's jobId changing, not other properties of it
    // Don't trigger on checkResults changing as the polling function updates it as needed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJobStatusReport.jobId, checkAggregator, isResultLoadingCancelled]);

  // #endregion

  // #region Listening for invalidation events to trigger a new check run

  const invalidateResultsIfNecessary = useCallback(
    (details: CheckResultsInvalidated) => {
      if (!checkAggregator || !isMountedRef.current) return;

      // This is not debounced or filtered by the selected checks: a later event would cancel the
      // debounce, and an unselected check's label must refresh too.
      if (shouldRefreshChecksInfo(details, projectId)) setChecksInfoRefreshKey((key) => key + 1);

      // Clear any existing timeout
      if (invalidateTimeoutRef.current) {
        clearTimeout(invalidateTimeoutRef.current);
        invalidateTimeoutRef.current = undefined;
      }

      // Set up a new debounced call
      invalidateTimeoutRef.current = setTimeout(() => {
        if (!isMountedRef.current) return;

        // Check if the invalidation applies to our current project and scope
        let applies =
          activeRanges.some((range) => range.projectId === details.projectId) &&
          (details.scope === 'all' ||
            (details.scope === 'book' &&
              details.bookId &&
              activeRanges.some((range) => range.start.book === details.bookId)));

        // If it applies to our scope, check if any of the invalidated checks are currently selected
        if (applies) {
          const changedCheckIds = new Set(details.checkIds);
          applies = selectedCheckTypeIds.some((checkId) => changedCheckIds.has(checkId));
        }

        // Trigger a new check run if the invalidation applies to us
        if (applies) setForceNewCheckRun((x) => x + 1);
      }, 1000); // Debounce for 1 second
    },
    [activeRanges, checkAggregator, projectId, selectedCheckTypeIds],
  );

  useEvent(network.getNetworkEvent(CHECK_RESULTS_INVALIDATED_EVENT), invalidateResultsIfNecessary);

  // #endregion

  // #region Cleaning up any active jobs and timeouts on unmount

  useEffect(() => {
    return () => {
      if (invalidateTimeoutRef.current) {
        clearTimeout(invalidateTimeoutRef.current);
        invalidateTimeoutRef.current = undefined;
      }

      if (pollingTimeoutRef.current) {
        clearTimeout(pollingTimeoutRef.current);
        pollingTimeoutRef.current = undefined;
      }

      abandonActiveJob();
    };
  }, [abandonActiveJob]);

  // #endregion

  // #region Helpers for rendering and interaction

  const openSettingsAndInventories = useCallback(() => {
    logger.info('Open check settings and inventories');
  }, []);

  /**
   * Creates a unique identifier for a CheckRunResult, used to provide a unique key to the UI and to
   * track which check result is selected.
   */
  const writeCheckId = useMemo(
    () => (result: CheckRunResult, index: number) =>
      `${result.checkResultUniqueId || ''}__${result.verseRef.book}_${result.verseRef.chapterNum}_${result.verseRef.verseNum}__${result.checkResultType}__${index}`,
    [],
  );

  const getLocalizedCheckDescription = useCallback(
    (checkId: string) => {
      if (isPlatformError(availableChecks)) return '';
      return availableChecks.find((check) => check.checkId === checkId)?.checkDescription ?? '';
    },
    [availableChecks],
  );

  const checksInfo = useChecksInfo(
    checkAggregator,
    projectId,
    availableChecks,
    getLocalizedCheckDescription,
    checksInfoRefreshKey,
  );

  /**
   * Selects the check result in the editor and focuses the editor.
   *
   * @param id - The unique identifier of the selected check result.
   */
  const selectCheckReferenceInEditor = useCallback(
    (id: string) => {
      const selectedResult = checkResultsRef.current.find(
        (result, index) => writeCheckId(result, index) === id,
      );
      if (!selectedResult) return;

      if (editorWebViewId && editorWebViewController) {
        // Set the focus and the range to the result in the editor
        papi.window.setFocus({ focusType: 'webView', id: editorWebViewId });
        const normalizeLocation = (location: typeof selectedResult.start) =>
          'jsonPath' in location
            ? {
                book: selectedResult.verseRef.book,
                chapterNum: selectedResult.verseRef.chapterNum,
                documentLocation: {
                  jsonPath: location.jsonPath,
                  ...('offset' in location ? { offset: location.offset } : {}),
                },
              }
            : location;
        // Records which result the editor was last asked for, so a failure that arrives late can
        // tell whether the user has since moved on.
        lastSelectRequestIdRef.current = id;
        // `callControllerSafely`, not a bare `.catch`: the tab can close between this callback
        // being handed to the result list and the user activating it, leaving a revoked proxy
        // whose property read throws SYNCHRONOUSLY, before there is a promise to catch on.
        callControllerSafely(
          () =>
            editorWebViewController.selectRange({
              // Transform deprecated check result locations to the new format. The old check result
              // types don't have book/chapter info in the location, so we need to add them.
              start: normalizeLocation(selectedResult.start),
              end: normalizeLocation(selectedResult.end),
            }),
          (e) => {
            logger.warn(`Checks: failed to select result in editor: ${getErrorMessage(e)}`);
            // Only fall back for the result still selected. A slow failure for a result the user
            // has since replaced with another selection would otherwise jump the scroll group
            // back to it, away from the one they are now reading.
            if (lastSelectRequestIdRef.current !== id) return;
            // The fallback covers a conversion failure in `convertScriptureRangeToEditorRange` or
            // a delivery failure (`selectRange` resolves once the message is posted to the editor,
            // and a closed tab leaves a revoked proxy). It moves this panel's own scroll group,
            // which was copied once when the panel opened. If the editor cannot place the exact
            // range, it still moves to the range's verse itself, so nothing more is needed here.
            setScrRef(selectedResult.verseRef);
          },
        );
      } else {
        // Could not get controller to set specific range, so at least set the verse ref. A late
        // failure for an earlier request must not move back from it.
        lastSelectRequestIdRef.current = undefined;
        setScrRef(selectedResult.verseRef);
      }
    },
    [setScrRef, writeCheckId, editorWebViewId, editorWebViewController],
  );

  const setDeniedStatusForResult = useCallback(
    (result: CheckRunResult, isDenied: boolean) => {
      if (!result || !projectId || !checkAggregator) return false;

      const currentCheckResults = checkResultsRef.current;
      if (currentCheckResults) {
        const resultIndex = currentCheckResults.findIndex((r) => deepEqual(r, result));
        if (resultIndex !== -1) {
          const newCheckResults = [...currentCheckResults];
          newCheckResults[resultIndex].isDenied = isDenied;
          setCheckResults(newCheckResults);
        } else {
          logger.info('Could not find check result in current results list, reloading');
          setForceNewCheckRun((x) => x + 1);
        }
      }
      return true;
    },
    [checkAggregator, projectId],
  );

  const handleDenyCheck = useCallback(
    async (result: CheckRunResult) => {
      if (!result || !result.checkId || !projectId || !checkAggregator) return false;

      let denyResultSuccess: boolean;
      try {
        denyResultSuccess = await checkAggregator.denyCheckResult(
          result.checkId,
          result.checkResultType,
          projectId,
          result.verseRef,
          result.itemText,
          result.checkResultUniqueId,
        );
      } catch (error) {
        // The deny/allow buttons are fire-and-forget, so without this catch any rejection becomes
        // an unhandled promise rejection with no UI. Show the shared "editing paused" warning for a
        // write-gate rejection during an automatic Send/Receive, and a warning for a corrupt
        // denied-results list; log everything else (rethrowing would land in the void — no caller
        // awaits these handlers).
        if (isSyncEditBlockedError(error)) notifySyncEditBlocked();
        else if (isDeniedResultsUnreadableError(error)) notifyDeniedResultsUnreadable();
        else logger.warn(`Could not deny check result: ${getErrorMessage(error)}`);
        return false;
      }
      if (!isMountedRef.current) return false;
      if (denyResultSuccess) setDeniedStatusForResult(result, true);
      else logger.debug(`Could not deny check result: ${JSON.stringify(result)}`);
      return denyResultSuccess;
    },
    [checkAggregator, projectId, setDeniedStatusForResult],
  );

  const handleAllowCheck = useCallback(
    async (result: CheckRunResult) => {
      if (!result || !result.checkId || !projectId || !checkAggregator) return false;

      let allowResultStatus: boolean;
      try {
        allowResultStatus = await checkAggregator.allowCheckResult(
          result.checkId,
          result.checkResultType,
          projectId,
          result.verseRef,
          result.itemText,
          result.checkResultUniqueId,
        );
      } catch (error) {
        // The deny/allow buttons are fire-and-forget, so without this catch any rejection becomes
        // an unhandled promise rejection with no UI. Show the shared "editing paused" warning for a
        // write-gate rejection during an automatic Send/Receive, and a warning for a corrupt
        // denied-results list; log everything else (rethrowing would land in the void — no caller
        // awaits these handlers).
        if (isSyncEditBlockedError(error)) notifySyncEditBlocked();
        else if (isDeniedResultsUnreadableError(error)) notifyDeniedResultsUnreadable();
        else logger.warn(`Could not allow check result: ${getErrorMessage(error)}`);
        return false;
      }
      if (!isMountedRef.current) return false;
      if (allowResultStatus) setDeniedStatusForResult(result, false);
      else logger.debug(`Could not allow check result: ${JSON.stringify(result)}`);
      return allowResultStatus;
    },
    [checkAggregator, projectId, setDeniedStatusForResult],
  );

  const handleSelectProject = useCallback(
    (newProjectId: string) => {
      updateWebViewDefinition({ projectId: newProjectId });
    },
    [updateWebViewDefinition],
  );

  const handleSelectScope = useCallback(
    (newScope: CheckScopes) => {
      setScope(newScope);
    },
    [setScope],
  );

  const handleSelectCheckType = useCallback(
    (updatedCheckIds: string[]) => {
      setSelectedCheckTypeIds(updatedCheckIds);
    },
    [setSelectedCheckTypeIds],
  );

  // Filter to scripture editor tabs only — without this filter, every project-bound web view
  // (e.g. the checks side panel itself) would falsely mark a project as "open" in the popover's
  // "Open Tabs" grouping.
  const editorWebViewFilter = useCallback(
    (webView: { webViewType: string }) => SCRIPTURE_EDITOR_WEB_VIEW_TYPES.has(webView.webViewType),
    [],
  );
  const allOpenProjectTabs = useOpenProjectTabs(editorWebViewFilter);
  const projectSelectorOpenTabs = useMemo<ProjectSelectorOpenTab[]>(
    () =>
      allOpenProjectTabs.map((tab) => ({
        projectId: tab.projectId,
        scrollGroupId: tab.scrollGroupId,
      })),
    [allOpenProjectTabs],
  );

  const handleCancelOperation = useCallback(async () => {
    await stopActiveJob();
    if (!isMountedRef.current) return;
    setIsResultLoadingCancelled(true);
  }, [stopActiveJob]);

  // The presentational panel renders results as a plain array; surface an empty list on the
  // PlatformError sentinel so the panel shows its empty state (matching the original behavior).
  const safeCheckResults = useMemo(
    () => (isPlatformError(checkResults) ? [] : checkResults),
    [checkResults],
  );

  const openBlockedReasonKey = getProjectOpenBlockedReasonKeyFromResult(
    activeJobStatusReport.error,
  );
  const openBlockedMessage = useProjectOpenBlockedMessage(openBlockedReasonKey);
  const displayedJobStatusReport = useMemo(
    () =>
      openBlockedReasonKey
        ? { ...activeJobStatusReport, error: openBlockedMessage }
        : activeJobStatusReport,
    [activeJobStatusReport, openBlockedReasonKey, openBlockedMessage],
  );

  // Shape the loaded project metadata into the list the panel renders in the project filter.
  const projects = useMemo<ChecksSidePanelProject[]>(() => {
    return Object.entries(projectIdsAndNames).map(([id, project]) => ({
      id,
      fullName: project.fullName,
      shortName: project.shortName,
      language: project.language,
      lastUsedAt: recencyMap.get(normalizeProjectId(id)),
    }));
  }, [projectIdsAndNames, recencyMap]);

  // #endregion

  return (
    <ChecksSidePanel
      localizedStrings={localizedStrings}
      isLoading={isLoadingAvailableChecks || !checkAggregator}
      projects={projects}
      selectedProjectId={projectId}
      scope={scope}
      selectedCheckTypeIds={selectedCheckTypeIds}
      checksInfo={checksInfo}
      checkResults={safeCheckResults}
      jobStatusReport={displayedJobStatusReport}
      hasActiveJob={activeJobStatusReport !== defaultJobStatusReport}
      isResultLoadingCancelled={isResultLoadingCancelled}
      getLocalizedCheckDescription={getLocalizedCheckDescription}
      openTabs={projectSelectorOpenTabs}
      onSelectProject={handleSelectProject}
      onSelectScope={handleSelectScope}
      onSelectCheckTypes={handleSelectCheckType}
      onAllowCheck={handleAllowCheck}
      onDenyCheck={handleDenyCheck}
      onOpenSettings={openSettingsAndInventories}
      onNavigateToResult={selectCheckReferenceInEditor}
      onCancelOperation={handleCancelOperation}
    />
  );
};
