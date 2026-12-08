import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPORT_DETAILS_CONSENT_DIALOG_TYPE } from '@renderer/components/dialogs/dialog-definition.model';
import {
  ABORTED,
  newPlatformError,
  RESOURCE_EXHAUSTED,
  type PlatformErrorCode,
} from 'platform-bible-utils';

/**
 * A deferred promise whose resolution/rejection is controlled externally, so each test can decide
 * exactly when `loadSpace` settles relative to the AsyncVariable timeout.
 */
type Deferred = {
  promise: Promise<unknown>;
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
};

// `loadSpace` mock; reassigned per test to a fresh deferred.
let loadSpaceDeferred: Deferred;
const mockLoadSpace = vi.fn(() => loadSpaceDeferred.promise);

// Hoisted so the same spies survive `vi.resetModules()` in `importService()`
const flowMocks = vi.hoisted(() => ({
  gatherAlwaysSentDetails: vi.fn(),
  gatherDetailsForConsent: vi.fn(),
  sendCommand: vi.fn(),
  settingsGet: vi.fn(),
  settingsSet: vi.fn(),
  showDialogInThisWindow: vi.fn(),
}));

vi.mock('@shared/services/app.service', () => ({
  appService: { getAppInfo: vi.fn().mockResolvedValue({ name: 'test' }) },
}));

vi.mock('@shared/services/command.service', () => ({
  sendCommand: flowMocks.sendCommand,
}));

vi.mock('@shared/services/settings.service', () => ({
  settingsService: { get: flowMocks.settingsGet, set: flowMocks.settingsSet },
}));

vi.mock('@renderer/services/dialog.service-shard', () => ({
  showDialogInThisWindow: flowMocks.showDialogInThisWindow,
}));

// The gatherers reach other processes; the pure helpers that decide what is sent stay real.
vi.mock('@renderer/services/usersnap-report-details.util', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@renderer/services/usersnap-report-details.util')>()),
  gatherAlwaysSentDetails: flowMocks.gatherAlwaysSentDetails,
  gatherDetailsForConsent: flowMocks.gatherDetailsForConsent,
}));

// Dependencies of the real report-details util module, never reached by these tests
vi.mock('@renderer/services/window.service-shard', () => ({
  getNavigationTargetWebView: vi.fn(),
}));
vi.mock('@shared/services/data-provider.service', () => ({
  dataProviderService: { get: vi.fn() },
}));
vi.mock('@shared/services/project-lookup.service', () => ({
  projectLookupService: { getMetadataForProject: vi.fn() },
}));
vi.mock('@shared/services/scroll-group.service', () => ({
  scrollGroupService: { getScrRef: vi.fn() },
}));

vi.mock('@shared/services/logger.service', () => ({
  logger: { debug: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

vi.mock('@shared/services/notification.service', () => ({
  notificationService: { send: vi.fn() },
}));

vi.mock('@usersnap/browser', () => ({
  loadSpace: () => mockLoadSpace(),
}));

/** Builds a mock SpaceApi with spy-able methods. */
function createMockSpaceApi() {
  return {
    destroy: vi.fn().mockResolvedValue(undefined),
    hide: vi.fn(),
    init: vi.fn().mockResolvedValue(undefined),
    logEvent: vi.fn(),
    on: vi.fn(),
    show: vi.fn(),
  };
}

/**
 * Mocks the build-time Usersnap space key for the next `importService()`. Core ships it empty; a
 * product built on core sets it, so most cases here run with a non-empty key.
 */
function mockSpaceApiKey(spaceApiKey: string): void {
  vi.doMock('@shared/data/platform.data', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@shared/data/platform.data')>()),
    USERSNAP_SPACE_API_KEY: spaceApiKey,
  }));
}

async function importService() {
  vi.resetModules();
  return import('@renderer/services/usersnap.service');
}

function resetLoadSpaceDeferred(): void {
  // Starts empty; the Promise executor below fills in resolve/reject synchronously.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  loadSpaceDeferred = {} as Deferred;
  loadSpaceDeferred.promise = new Promise<unknown>((resolve, reject) => {
    loadSpaceDeferred.resolve = resolve;
    loadSpaceDeferred.reject = reject;
  });
}

describe('initializeUsersnapApi load/init timeout/race logic', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    resetLoadSpaceDeferred();
    mockSpaceApiKey('test-space-key');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.doUnmock('@shared/data/platform.data');
  });

  it('without a space key: resolves without loading the space or starting the timeout', async () => {
    mockSpaceApiKey('');
    const { initializeUsersnapApi } = await importService();
    const { logger } = await import('@shared/services/logger.service');

    await expect(initializeUsersnapApi()).resolves.toBeUndefined();

    expect(mockLoadSpace).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(logger.info).toHaveBeenCalledWith(
      'Usersnap is not configured (no space API key); feedback forms are unavailable',
    );
  });

  it('resolves before the timeout: api.init called, no destroy', async () => {
    const { initializeUsersnapApi } = await importService();
    const spaceApi = createMockSpaceApi();

    const initPromise = initializeUsersnapApi();

    loadSpaceDeferred.resolve(spaceApi);
    await initPromise;

    expect(spaceApi.init).toHaveBeenCalledTimes(1);
    expect(spaceApi.init).toHaveBeenCalledWith(
      expect.objectContaining({ nativeScreenshot: true, collectGeoLocation: 'none' }),
    );
    expect(spaceApi.destroy).not.toHaveBeenCalled();
  });

  it('resolves after the timeout: startup unblocked, late space destroyed', async () => {
    const { initializeUsersnapApi, USERSNAP_INIT_TIMEOUT_MS } = await importService();
    const spaceApi = createMockSpaceApi();

    const initPromise = initializeUsersnapApi();

    // Fire the timeout first; this rejects initVar.promise so startup settles via the outer catch
    // rather than waiting on the load.
    await vi.advanceTimersByTimeAsync(USERSNAP_INIT_TIMEOUT_MS);
    await expect(initPromise).resolves.toBeUndefined();

    // load + init completes late: the orphan is destroyed in the fire-and-forget IIFE, so wait for
    // that side effect. `vi.waitFor` polls on a timer, hence real timers.
    loadSpaceDeferred.resolve(spaceApi);
    vi.useRealTimers();
    await vi.waitFor(() => expect(spaceApi.destroy).toHaveBeenCalledTimes(1));
  });

  it('rejects before the timeout: initialization resolves without throwing', async () => {
    const { initializeUsersnapApi } = await importService();

    const initPromise = initializeUsersnapApi();

    loadSpaceDeferred.reject(new Error('network down'));

    // The rejection flows into the outer catch, so startup settles gracefully rather than throwing.
    await expect(initPromise).resolves.toBeUndefined();
  });

  it('rejects after the timeout: late rejection is swallowed, startup still resolves', async () => {
    const { initializeUsersnapApi, USERSNAP_INIT_TIMEOUT_MS } = await importService();
    const { logger } = await import('@shared/services/logger.service');

    const initPromise = initializeUsersnapApi();

    // Timeout fires first, so startup has already settled via the outer catch.
    await vi.advanceTimersByTimeAsync(USERSNAP_INIT_TIMEOUT_MS);
    await expect(initPromise).resolves.toBeUndefined();

    // loadSpace rejects late: the IIFE catch logs it at debug rather than letting it surface as an
    // unhandled rejection that could crash startup.
    loadSpaceDeferred.reject(new Error('network down'));
    vi.useRealTimers();
    await vi.waitFor(() =>
      expect(logger.debug).toHaveBeenCalledWith(
        'Usersnap load/init failed (or cleanup failed) after timeout:',
        expect.any(Error),
      ),
    );
  });

  it('destroy rejecting after the timeout is swallowed, startup still resolves', async () => {
    const { initializeUsersnapApi, USERSNAP_INIT_TIMEOUT_MS } = await importService();
    const { logger } = await import('@shared/services/logger.service');
    const spaceApi = createMockSpaceApi();
    // Cleanup of the late orphan itself fails.
    spaceApi.destroy = vi.fn().mockRejectedValue(new Error('destroy failed'));

    const initPromise = initializeUsersnapApi();

    await vi.advanceTimersByTimeAsync(USERSNAP_INIT_TIMEOUT_MS);
    await expect(initPromise).resolves.toBeUndefined();

    // load + init completes late; destroying the orphan throws, but the same IIFE catch keeps it
    // from becoming an unhandled rejection.
    loadSpaceDeferred.resolve(spaceApi);
    vi.useRealTimers();
    await vi.waitFor(() =>
      expect(logger.debug).toHaveBeenCalledWith(
        'Usersnap load/init failed (or cleanup failed) after timeout:',
        expect.any(Error),
      ),
    );
    expect(spaceApi.destroy).toHaveBeenCalledTimes(1);
  });
});

describe('close-button styling of the open form', () => {
  const REPORT_ISSUE_KEY = 'test-report-issue-key';
  const SUBMIT_IDEA_KEY = 'test-submit-idea-key';

  type FormEventHandler = (event: unknown) => void;

  /**
   * Initializes the service and returns its `open` and `close` handlers, wrapped to fill in the
   * rest of the event Usersnap passes.
   */
  async function initializeAndGetFormHandlers() {
    const { initializeUsersnapApi } = await importService();
    const spaceApi = createMockSpaceApi();
    const initPromise = initializeUsersnapApi();
    loadSpaceDeferred.resolve(spaceApi);
    await initPromise;

    const getHandler = (eventName: string): FormEventHandler => {
      const call = spaceApi.on.mock.calls.find(([name]) => name === eventName);
      if (!call) throw new Error(`No '${eventName}' handler registered`);
      return call[1];
    };
    const openHandler = getHandler('open');
    const closeHandler = getHandler('close');
    let apiKeyOfLastOpen = '';
    return {
      open: ({ apiKey }: { apiKey: string }) => {
        apiKeyOfLastOpen = apiKey;
        openHandler({ type: 'open', apiKey, api: { setValue: vi.fn() } });
      },
      close: () => closeHandler({ type: 'close', apiKey: apiKeyOfLastOpen, isCancel: true }),
      spaceApi,
    };
  }

  /**
   * Adds a `<us-widget>` whose shadow root holds the form's header buttons, as Usersnap renders it.
   * The idea form renders no annotation close button until the user starts a screenshot.
   */
  function addUsersnapWidget({ withAnnotationCloseButton = true } = {}): ShadowRoot {
    const widget = document.createElement('us-widget');
    const shadowRoot = widget.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `
      <div class="header">
        <button aria-label="Collapse form">-</button>
        ${withAnnotationCloseButton ? '<button title="Close annotation">x</button>' : ''}
      </div>`;
    document.body.appendChild(widget);
    return shadowRoot;
  }

  /** Adds the annotation close button the widget renders when the user starts a screenshot. */
  function addAnnotationCloseButton(shadowRoot: ShadowRoot): HTMLButtonElement {
    const button = document.createElement('button');
    button.title = 'Close annotation';
    button.textContent = 'x';
    shadowRoot.appendChild(button);
    return button;
  }

  /** Lets pending MutationObserver callbacks, which are delivered as microtasks, run. */
  async function flushMutationObservers(): Promise<void> {
    await vi.advanceTimersByTimeAsync(0);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    resetLoadSpaceDeferred();
    vi.doMock('@shared/data/platform.data', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@shared/data/platform.data')>()),
      USERSNAP_SPACE_API_KEY: 'test-space-key',
      USERSNAP_PROJECT_REPORT_ISSUE_API_KEY: REPORT_ISSUE_KEY,
      USERSNAP_PROJECT_SUBMIT_IDEA_API_KEY: SUBMIT_IDEA_KEY,
    }));
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.doUnmock('@shared/data/platform.data');
  });

  it('report form: replaces the annotation close button with a close button after collapse', async () => {
    const { open, close } = await initializeAndGetFormHandlers();
    // The widget and its shadow root exist before the form opens, so nothing new is added on open.
    const shadowRoot = addUsersnapWidget();

    open({ apiKey: REPORT_ISSUE_KEY });
    await vi.advanceTimersByTimeAsync(200);

    expect(shadowRoot.querySelector('button[title="Close annotation"]')).toBeNull();
    const collapseButton = shadowRoot.querySelector('button[aria-label="Collapse form"]');
    const newCloseButton = shadowRoot.querySelector('button[aria-label="Close feedback form"]');
    expect(newCloseButton).not.toBeNull();
    expect(collapseButton?.nextElementSibling).toBe(newCloseButton);
    expect(vi.getTimerCount()).toBe(0);

    close();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('idea form: moves the annotation close button to the bottom of the form', async () => {
    const { open } = await initializeAndGetFormHandlers();
    const shadowRoot = addUsersnapWidget();

    open({ apiKey: SUBMIT_IDEA_KEY });
    await vi.advanceTimersByTimeAsync(200);

    const closeButton = shadowRoot.querySelector<HTMLButtonElement>(
      'button[title="Close annotation"]',
    );
    expect(closeButton).not.toBeNull();
    // `top: unset` is not asserted: jsdom's style parser drops the `unset` keyword.
    expect(closeButton?.style.right).toBe('22ch');
    expect(closeButton?.style.height).toBe('54px');
    expect(closeButton?.style.bottom).toBe('0px');
    expect(shadowRoot.querySelector('button[aria-label="Close feedback form"]')).toBeNull();
  });

  it('idea form: styles an annotation close button that appears after the form opened', async () => {
    const { open } = await initializeAndGetFormHandlers();
    const shadowRoot = addUsersnapWidget({ withAnnotationCloseButton: false });

    open({ apiKey: SUBMIT_IDEA_KEY });
    // The user may take any amount of time before starting a screenshot.
    await vi.advanceTimersByTimeAsync(15_000);

    const closeButton = addAnnotationCloseButton(shadowRoot);
    await flushMutationObservers();

    expect(closeButton.style.right).toBe('22ch');
    expect(closeButton.style.bottom).toBe('0px');
    expect(closeButton.style.height).toBe('54px');
  });

  it('idea form: leaves an annotation close button alone once the form has closed', async () => {
    const { open, close } = await initializeAndGetFormHandlers();
    const shadowRoot = addUsersnapWidget({ withAnnotationCloseButton: false });
    const disconnectSpy = vi.spyOn(MutationObserver.prototype, 'disconnect');

    open({ apiKey: SUBMIT_IDEA_KEY });
    await vi.advanceTimersByTimeAsync(200);
    close();

    const closeButton = addAnnotationCloseButton(shadowRoot);
    await flushMutationObservers();

    expect(closeButton.style.right).toBe('');
    expect(closeButton.style.bottom).toBe('');
    expect(closeButton.style.height).toBe('');
    // Styling after close is also ruled out by the cleared form key, so check the observer itself
    // stops too rather than living on for the rest of the session.
    const disconnectCallCount = disconnectSpy.mock.calls.length;
    disconnectSpy.mockRestore();
    expect(disconnectCallCount).toBe(1);
  });

  it('report form: the added close button closes the open form', async () => {
    const { open, spaceApi } = await initializeAndGetFormHandlers();
    const widgetApi = { open: vi.fn(), close: vi.fn() };
    spaceApi.show.mockResolvedValue(widgetApi);
    const shadowRoot = addUsersnapWidget();

    open({ apiKey: REPORT_ISSUE_KEY });
    await vi.advanceTimersByTimeAsync(200);
    shadowRoot
      .querySelector<HTMLButtonElement>('button[aria-label="Close feedback form"]')
      ?.dispatchEvent(new MouseEvent('click'));
    await vi.advanceTimersByTimeAsync(0);

    expect(spaceApi.show).toHaveBeenCalledWith(REPORT_ISSUE_KEY);
    expect(widgetApi.close).toHaveBeenCalledTimes(1);
  });

  it('report form: adds only one close button when the widget re-renders after styling', async () => {
    const { open } = await initializeAndGetFormHandlers();
    const shadowRoot = addUsersnapWidget();

    open({ apiKey: REPORT_ISSUE_KEY });
    await vi.advanceTimersByTimeAsync(200);
    expect(shadowRoot.querySelectorAll('button[aria-label="Close feedback form"]')).toHaveLength(1);

    shadowRoot.appendChild(document.createElement('div'));
    await flushMutationObservers();
    shadowRoot.appendChild(document.createElement('div'));
    await flushMutationObservers();

    expect(shadowRoot.querySelectorAll('button[aria-label="Close feedback form"]')).toHaveLength(1);
  });

  it('report form: removes an annotation close button the widget renders later', async () => {
    const { open } = await initializeAndGetFormHandlers();
    const shadowRoot = addUsersnapWidget();

    open({ apiKey: REPORT_ISSUE_KEY });
    await vi.advanceTimersByTimeAsync(200);

    addAnnotationCloseButton(shadowRoot);
    await flushMutationObservers();

    expect(shadowRoot.querySelector('button[title="Close annotation"]')).toBeNull();
    expect(shadowRoot.querySelectorAll('button[aria-label="Close feedback form"]')).toHaveLength(1);
  });

  it('keeps polling until the widget appears', async () => {
    const { open } = await initializeAndGetFormHandlers();

    open({ apiKey: REPORT_ISSUE_KEY });
    await vi.advanceTimersByTimeAsync(1000);
    expect(vi.getTimerCount()).toBe(1);

    const shadowRoot = addUsersnapWidget();
    await vi.advanceTimersByTimeAsync(200);

    expect(shadowRoot.querySelector('button[title="Close annotation"]')).toBeNull();
    expect(shadowRoot.querySelector('button[aria-label="Close feedback form"]')).not.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops polling on close before the widget appears', async () => {
    const { open, close } = await initializeAndGetFormHandlers();

    open({ apiKey: REPORT_ISSUE_KEY });
    await vi.advanceTimersByTimeAsync(300);
    expect(vi.getTimerCount()).toBe(1);

    close();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('gives up polling after 10 seconds when the widget never appears', async () => {
    const { open } = await initializeAndGetFormHandlers();
    const { logger } = await import('@shared/services/logger.service');

    open({ apiKey: REPORT_ISSUE_KEY });
    await vi.advanceTimersByTimeAsync(10_000);

    expect(vi.getTimerCount()).toBe(0);
    expect(logger.warn).toHaveBeenCalledWith(
      'Timeout reached while waiting for the Usersnap widget to appear',
    );
  });
});

describe('openUsersnapForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetLoadSpaceDeferred();
    mockSpaceApiKey('test-space-key');
  });

  afterEach(() => {
    vi.doUnmock('@shared/data/platform.data');
  });

  it('without a project key: tells the user the forms are not configured instead of opening one', async () => {
    const { initializeUsersnapApi, openUsersnapForm } = await importService();
    const { notificationService } = await import('@shared/services/notification.service');
    const spaceApi = createMockSpaceApi();
    const initPromise = initializeUsersnapApi();
    loadSpaceDeferred.resolve(spaceApi);
    await initPromise;

    await openUsersnapForm('');

    expect(spaceApi.show).not.toHaveBeenCalled();
    expect(notificationService.send).toHaveBeenCalledWith({
      message: '%mainMenu_feedback_notConfigured%',
      severity: 'warning',
    });
  });

  it('after startup could not load Usersnap: tells the user the form is unavailable', async () => {
    const { initializeUsersnapApi, openUsersnapForm } = await importService();
    const { notificationService } = await import('@shared/services/notification.service');
    const initPromise = initializeUsersnapApi();
    loadSpaceDeferred.reject(
      new Error('Failed to load the widget: Wrong API key or paused project'),
    );
    await initPromise;

    await openUsersnapForm('test-report-issue-key');

    expect(notificationService.send).toHaveBeenCalledWith({
      message: '%mainMenu_feedback_unavailable_2%',
      severity: 'warning',
    });
  });

  it('without a space key: tells the user the forms are not configured', async () => {
    mockSpaceApiKey('');
    const { initializeUsersnapApi, openUsersnapForm } = await importService();
    const { notificationService } = await import('@shared/services/notification.service');
    await initializeUsersnapApi();

    await openUsersnapForm('test-report-issue-key');

    expect(mockLoadSpace).not.toHaveBeenCalled();
    expect(notificationService.send).toHaveBeenCalledWith({
      message: '%mainMenu_feedback_notConfigured%',
      severity: 'warning',
    });
  });
});

describe('report and idea flows', () => {
  const REPORT_ISSUE_KEY = 'test-report-issue-key';
  const SUBMIT_IDEA_KEY = 'test-submit-idea-key';
  const REGISTRATION_EMAIL = 'registered@example.org';
  const TYPED_EMAIL = 'typed@example.org';
  const LAST_TYPED_EMAIL_KEY = 'platform-bible.usersnapLastTypedEmail';
  const PERSONAL_LABELS = [
    'Registered user',
    'Email',
    'Supporter',
    'Computer name',
    'Component',
    'Log',
    'Previous log',
  ];
  const detailsForConsent = {
    registeredUser: 'Registered Name',
    email: REGISTRATION_EMAIL,
    supporter: 'Supporter Org',
    computerName: 'TEST-PC',
    component: 'Project GEN 1:1',
  };

  type SpaceEventHandler = (event: unknown) => void;

  /**
   * Initializes the service against a mock space. The returned helpers act as the Usersnap widget:
   * each fires one space event for a form and returns what the handler set on it.
   */
  async function initializeWidget() {
    const service = await importService();
    const spaceApi = createMockSpaceApi();
    const widgetApi = {
      open: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    };
    spaceApi.show.mockResolvedValue(widgetApi);
    const initPromise = service.initializeUsersnapApi();
    loadSpaceDeferred.resolve(spaceApi);
    await initPromise;

    const getHandler = (eventName: string): SpaceEventHandler => {
      const call = spaceApi.on.mock.calls.find(([name]) => name === eventName);
      if (!call) throw new Error(`No '${eventName}' handler registered`);
      return call[1];
    };
    const setValueOf = (eventName: 'open' | 'beforeSubmit', apiKey: string) => {
      const setValue = vi.fn();
      getHandler(eventName)({ type: eventName, apiKey, api: { setValue }, values: {} });
      return setValue;
    };

    return {
      service,
      spaceApi,
      widgetApi,
      /** The value the `open` handler set on the email field */
      openForm: (apiKey: string): unknown => {
        const setValue = setValueOf('open', apiKey);
        expect(setValue).toHaveBeenCalledWith('visitor', expect.anything());
        return setValue.mock.calls.find(([key]) => key === 'visitor')?.[1];
      },
      /** The hidden data the `beforeSubmit` handler set */
      customOnSubmit: (apiKey: string): Record<string, string> => {
        const setValue = setValueOf('beforeSubmit', apiKey);
        const call = setValue.mock.calls.find(([key]) => key === 'custom');
        if (!call) throw new Error('beforeSubmit did not set custom');
        return call[1];
      },
      submit: (apiKey: string, visitor: string | undefined) =>
        getHandler('submit')({ type: 'submit', apiKey, values: { visitor } }),
      closeForm: (apiKey: string) =>
        getHandler('close')({ type: 'close', apiKey, isCancel: false }),
    };
  }

  function expectNoPersonalLabels(custom: Record<string, string>) {
    PERSONAL_LABELS.forEach((label) => expect(custom).not.toHaveProperty(label));
  }

  function logsWereRead(): boolean {
    return flowMocks.sendCommand.mock.calls.some(
      ([command]) => command === 'platform.getFeedbackLogs',
    );
  }

  beforeEach(() => {
    // The `open` handler starts polling for the widget's shadow root; fake timers drop that poll
    // when each test ends.
    vi.useFakeTimers();
    vi.clearAllMocks();
    resetLoadSpaceDeferred();
    localStorage.clear();
    vi.doMock('@shared/data/platform.data', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@shared/data/platform.data')>()),
      USERSNAP_SPACE_API_KEY: 'test-space-key',
      USERSNAP_PROJECT_REPORT_ISSUE_API_KEY: REPORT_ISSUE_KEY,
      USERSNAP_PROJECT_SUBMIT_IDEA_API_KEY: SUBMIT_IDEA_KEY,
    }));

    flowMocks.gatherAlwaysSentDetails.mockReset();
    flowMocks.gatherAlwaysSentDetails.mockImplementation(async (feedbackType: string) => ({
      App: 'test',
      'Feedback type': feedbackType,
    }));
    flowMocks.gatherDetailsForConsent.mockReset();
    flowMocks.gatherDetailsForConsent.mockResolvedValue({ ...detailsForConsent });
    flowMocks.settingsGet.mockReset();
    flowMocks.settingsGet.mockResolvedValue('');
    flowMocks.settingsSet.mockReset();
    flowMocks.settingsSet.mockResolvedValue(true);
    flowMocks.showDialogInThisWindow.mockReset();
    // "Your registration email" and "Include details"
    flowMocks.showDialogInThisWindow.mockResolvedValue({
      includePersonalDetails: true,
      area: 'SIL Asia',
      replyEmail: REGISTRATION_EMAIL,
    });
    flowMocks.sendCommand.mockReset();
    flowMocks.sendCommand.mockImplementation(async (command: string) => {
      if (command === 'platform.getFeedbackLogs')
        return { log: 'log text', previousLog: 'previous log text' };
      if (command === 'paratextRegistration.getParatextRegistrationData')
        return {
          name: 'Registered Name',
          email: REGISTRATION_EMAIL,
          supporterName: 'Supporter Org',
        };
      throw new Error(`Unexpected command ${command}`);
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.doUnmock('@shared/data/platform.data');
    document.body.innerHTML = '';
  });

  it('not configured: warns without showing the dialog', async () => {
    vi.doMock('@shared/data/platform.data', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@shared/data/platform.data')>()),
      USERSNAP_SPACE_API_KEY: 'test-space-key',
      USERSNAP_PROJECT_REPORT_ISSUE_API_KEY: '',
    }));
    const { service, spaceApi } = await initializeWidget();
    const { notificationService } = await import('@shared/services/notification.service');

    await service.openReportIssueFlow();

    expect(notificationService.send).toHaveBeenCalledWith({
      message: '%mainMenu_feedback_notConfigured%',
      severity: 'warning',
    });
    expect(flowMocks.showDialogInThisWindow).not.toHaveBeenCalled();
    expect(flowMocks.gatherDetailsForConsent).not.toHaveBeenCalled();
    expect(flowMocks.gatherAlwaysSentDetails).not.toHaveBeenCalled();
    expect(spaceApi.show).not.toHaveBeenCalled();
  });

  it('not initialized: warns without showing the dialog', async () => {
    const service = await importService();
    const { notificationService } = await import('@shared/services/notification.service');
    const initPromise = service.initializeUsersnapApi();
    loadSpaceDeferred.reject(new Error('network down'));
    await initPromise;

    await service.openReportIssueFlow();

    expect(notificationService.send).toHaveBeenCalledWith({
      message: '%mainMenu_feedback_unavailable_2%',
      severity: 'warning',
    });
    expect(flowMocks.showDialogInThisWindow).not.toHaveBeenCalled();
    expect(flowMocks.gatherDetailsForConsent).not.toHaveBeenCalled();
  });

  it('cancel: no form opens', async () => {
    flowMocks.showDialogInThisWindow.mockResolvedValue(undefined);
    const { service, spaceApi, customOnSubmit } = await initializeWidget();

    await service.openReportIssueFlow();

    expect(flowMocks.showDialogInThisWindow).toHaveBeenCalledTimes(1);
    expect(spaceApi.show).not.toHaveBeenCalled();
    expect(logsWereRead()).toBe(false);
    expect(flowMocks.settingsSet).not.toHaveBeenCalled();
    expect(customOnSubmit(REPORT_ISSUE_KEY)).toEqual({});

    // The flow is no longer pending, so the next request shows the dialog again
    await service.openReportIssueFlow();
    expect(flowMocks.showDialogInThisWindow).toHaveBeenCalledTimes(2);
  });

  it.each<PlatformErrorCode>([ABORTED, RESOURCE_EXHAUSTED])(
    'dialog aborted: treated as cancel (%s)',
    async (code) => {
      flowMocks.showDialogInThisWindow.mockRejectedValue(
        newPlatformError('Overlay was replaced by a new request', code),
      );
      const { service, spaceApi } = await initializeWidget();

      await service.openReportIssueFlow();

      expect(spaceApi.show).not.toHaveBeenCalled();
      expect(logsWereRead()).toBe(false);
      expect(flowMocks.settingsSet).not.toHaveBeenCalled();

      await service.openReportIssueFlow();
      expect(flowMocks.showDialogInThisWindow).toHaveBeenCalledTimes(2);
    },
  );

  it.each<[string, string | undefined, string]>([
    ['nothing typed before: empty', undefined, ''],
    ['the last typed address', TYPED_EMAIL, TYPED_EMAIL],
  ])(
    'dialog fails otherwise: form opens with always-sent only, visitor %s',
    async (_case, stored, expectedVisitor) => {
      if (stored) localStorage.setItem(LAST_TYPED_EMAIL_KEY, stored);
      flowMocks.showDialogInThisWindow.mockRejectedValue(new Error('The window is closing'));
      const { service, spaceApi, widgetApi, openForm, customOnSubmit } = await initializeWidget();
      const { logger } = await import('@shared/services/logger.service');

      await service.openReportIssueFlow();

      expect(logger.warn).toHaveBeenCalledWith(
        'Could not show the report details dialog; opening the form with technical details only: The window is closing',
      );
      expect(spaceApi.show).toHaveBeenCalledWith(REPORT_ISSUE_KEY);
      expect(widgetApi.open).toHaveBeenCalledTimes(1);
      expect(openForm(REPORT_ISSUE_KEY)).toBe(expectedVisitor);
      expect(openForm(REPORT_ISSUE_KEY)).not.toBe(REGISTRATION_EMAIL);
      expect(customOnSubmit(REPORT_ISSUE_KEY)).toEqual({
        App: 'test',
        'Feedback type': 'BugReport',
      });
      expect(logsWereRead()).toBe(false);
      expect(flowMocks.settingsSet).not.toHaveBeenCalled();
    },
  );

  it('second trigger while pending is ignored', async () => {
    let answerDialog: (choice: unknown) => void = () => {};
    flowMocks.showDialogInThisWindow.mockReturnValue(
      new Promise((resolve) => {
        answerDialog = resolve;
      }),
    );
    const { service, spaceApi } = await initializeWidget();
    const { logger } = await import('@shared/services/logger.service');

    const firstFlow = service.openReportIssueFlow();
    await vi.waitFor(() => expect(flowMocks.showDialogInThisWindow).toHaveBeenCalledTimes(1));
    await service.openReportIssueFlow();

    expect(flowMocks.showDialogInThisWindow).toHaveBeenCalledTimes(1);
    expect(flowMocks.gatherDetailsForConsent).toHaveBeenCalledTimes(1);
    expect(logger.info).toHaveBeenCalledWith(
      'Ignoring "Report a problem": a report is already being prepared',
    );

    answerDialog({ includePersonalDetails: false });
    await firstFlow;
    expect(spaceApi.show).toHaveBeenCalledTimes(1);
  });

  it('open form is closed before the dialog', async () => {
    const { service, spaceApi, widgetApi, openForm } = await initializeWidget();
    openForm(SUBMIT_IDEA_KEY);

    await service.openReportIssueFlow();

    expect(spaceApi.show).toHaveBeenNthCalledWith(1, SUBMIT_IDEA_KEY);
    expect(widgetApi.close).toHaveBeenCalledTimes(1);
    expect(widgetApi.close.mock.invocationCallOrder[0]).toBeLessThan(
      flowMocks.showDialogInThisWindow.mock.invocationCallOrder[0],
    );
    expect(spaceApi.show).toHaveBeenLastCalledWith(REPORT_ISSUE_KEY);
  });

  it('consent: custom has personal details and logs; visitor is the chosen registration email', async () => {
    flowMocks.settingsGet.mockResolvedValue('UBS Africa');
    localStorage.setItem(LAST_TYPED_EMAIL_KEY, TYPED_EMAIL);
    const { service, openForm, customOnSubmit } = await initializeWidget();

    await service.openReportIssueFlow();

    expect(flowMocks.showDialogInThisWindow).toHaveBeenCalledWith(
      REPORT_DETAILS_CONSENT_DIALOG_TYPE,
      {
        isModal: true,
        details: detailsForConsent,
        initialArea: 'UBS Africa',
        lastTypedEmail: TYPED_EMAIL,
      },
    );
    expect(flowMocks.settingsGet).toHaveBeenCalledWith('platform.feedbackArea');
    const logsCallIndex = flowMocks.sendCommand.mock.calls.findIndex(
      ([command]) => command === 'platform.getFeedbackLogs',
    );
    expect(flowMocks.sendCommand.mock.invocationCallOrder[logsCallIndex]).toBeGreaterThan(
      flowMocks.showDialogInThisWindow.mock.invocationCallOrder[0],
    );
    expect(openForm(REPORT_ISSUE_KEY)).toBe(REGISTRATION_EMAIL);
    expect(customOnSubmit(REPORT_ISSUE_KEY)).toEqual({
      App: 'test',
      'Feedback type': 'BugReport',
      'Registered user': 'Registered Name',
      Supporter: 'Supporter Org',
      'Computer name': 'TEST-PC',
      Component: 'Project GEN 1:1',
      Log: 'log text',
      'Previous log': 'previous log text',
      Area: 'SIL Asia',
    });
    expect(flowMocks.settingsSet).toHaveBeenCalledWith('platform.feedbackArea', 'SIL Asia');
  });

  it('decline: no personal labels, logs never fetched, Area saved', async () => {
    flowMocks.showDialogInThisWindow.mockResolvedValue({
      includePersonalDetails: false,
      area: 'UBS Africa',
    });
    const { service, openForm, customOnSubmit } = await initializeWidget();

    await service.openReportIssueFlow();

    expect(openForm(REPORT_ISSUE_KEY)).toBe('');
    const custom = customOnSubmit(REPORT_ISSUE_KEY);
    expectNoPersonalLabels(custom);
    expect(custom).toEqual({ App: 'test', 'Feedback type': 'BugReport', Area: 'UBS Africa' });
    expect(logsWereRead()).toBe(false);
    expect(flowMocks.settingsSet).toHaveBeenCalledWith('platform.feedbackArea', 'UBS Africa');
  });

  it('"Your registration email" without details: visitor is the registration email, no personal labels', async () => {
    flowMocks.showDialogInThisWindow.mockResolvedValue({
      includePersonalDetails: false,
      replyEmail: REGISTRATION_EMAIL,
    });
    const { service, openForm, customOnSubmit } = await initializeWidget();

    await service.openReportIssueFlow();

    expect(openForm(REPORT_ISSUE_KEY)).toBe(REGISTRATION_EMAIL);
    const custom = customOnSubmit(REPORT_ISSUE_KEY);
    expectNoPersonalLabels(custom);
    expect(JSON.stringify(custom)).not.toContain(REGISTRATION_EMAIL);
    expect(logsWereRead()).toBe(false);
  });

  it('"Don\'t reply to me" with details: visitor empty, personal details still sent', async () => {
    localStorage.setItem(LAST_TYPED_EMAIL_KEY, TYPED_EMAIL);
    const { service, openForm, customOnSubmit, closeForm } = await initializeWidget();

    // A report replied to at the registration email; Usersnap may remember it in the field
    await service.openReportIssueFlow();
    expect(openForm(REPORT_ISSUE_KEY)).toBe(REGISTRATION_EMAIL);
    closeForm(REPORT_ISSUE_KEY);

    flowMocks.showDialogInThisWindow.mockResolvedValue({ includePersonalDetails: true });
    await service.openReportIssueFlow();

    // Neither the registration email nor the last typed address
    expect(openForm(REPORT_ISSUE_KEY)).toBe('');
    const custom = customOnSubmit(REPORT_ISSUE_KEY);
    expect(custom['Registered user']).toBe('Registered Name');
    expect(custom.Log).toBe('log text');
  });

  it.each([
    [
      'registration email, with details',
      { includePersonalDetails: true, replyEmail: REGISTRATION_EMAIL },
    ],
    [
      'registration email, without details',
      { includePersonalDetails: false, replyEmail: REGISTRATION_EMAIL },
    ],
    ['no reply, with details', { includePersonalDetails: true }],
    ['no reply, without details', { includePersonalDetails: false }],
  ])('hidden data never contains the registration email (%s)', async (_case, choice) => {
    flowMocks.showDialogInThisWindow.mockResolvedValue(choice);
    const { service, customOnSubmit } = await initializeWidget();

    await service.openReportIssueFlow();

    const custom = customOnSubmit(REPORT_ISSUE_KEY);
    expect(custom['Feedback type']).toBe('BugReport');
    expect(custom).not.toHaveProperty('Email');
    expect(JSON.stringify(custom)).not.toContain(REGISTRATION_EMAIL);
  });

  it('unregistered: the dialog is offered the last typed address', async () => {
    localStorage.setItem(LAST_TYPED_EMAIL_KEY, TYPED_EMAIL);
    const unregisteredDetails = { computerName: 'TEST-PC', component: 'Project GEN 1:1' };
    flowMocks.gatherDetailsForConsent.mockResolvedValue(unregisteredDetails);
    flowMocks.showDialogInThisWindow.mockResolvedValue({
      includePersonalDetails: false,
      replyEmail: TYPED_EMAIL,
    });
    const { service, openForm } = await initializeWidget();

    await service.openReportIssueFlow();

    expect(flowMocks.showDialogInThisWindow).toHaveBeenCalledWith(
      REPORT_DETAILS_CONSENT_DIALOG_TYPE,
      expect.objectContaining({ details: unregisteredDetails, lastTypedEmail: TYPED_EMAIL }),
    );
    expect(openForm(REPORT_ISSUE_KEY)).toBe(TYPED_EMAIL);
  });

  it('an address edited in the dialog reaches the form and is recorded on submit', async () => {
    const editedEmail = 'edited@example.org';
    flowMocks.showDialogInThisWindow.mockResolvedValue({
      includePersonalDetails: true,
      replyEmail: editedEmail,
    });
    const { service, openForm, submit } = await initializeWidget();

    await service.openReportIssueFlow();

    expect(openForm(REPORT_ISSUE_KEY)).toBe(editedEmail);
    submit(REPORT_ISSUE_KEY, editedEmail);
    expect(localStorage.getItem(LAST_TYPED_EMAIL_KEY)).toBe(editedEmail);
  });

  it('the chosen registration email is not recorded on submit', async () => {
    const { service, openForm, submit } = await initializeWidget();

    await service.openReportIssueFlow();

    expect(openForm(REPORT_ISSUE_KEY)).toBe(REGISTRATION_EMAIL);
    submit(REPORT_ISSUE_KEY, REGISTRATION_EMAIL);
    expect(localStorage.getItem(LAST_TYPED_EMAIL_KEY)).toBeNull();
  });

  it('idea after consented report: visitor is not the registration email', async () => {
    const { service, openForm, customOnSubmit, submit, closeForm } = await initializeWidget();
    await service.openReportIssueFlow();
    expect(openForm(REPORT_ISSUE_KEY)).toBe(REGISTRATION_EMAIL);
    submit(REPORT_ISSUE_KEY, REGISTRATION_EMAIL);
    closeForm(REPORT_ISSUE_KEY);

    await service.openSubmitIdeaFlow();

    expect(openForm(SUBMIT_IDEA_KEY)).toBe('');
    const custom = customOnSubmit(SUBMIT_IDEA_KEY);
    expectNoPersonalLabels(custom);
    expect(custom).toEqual({ App: 'test', 'Feedback type': 'Idea' });
  });

  it('idea: no dialog, never reads the details for consent or the logs', async () => {
    const { service, spaceApi } = await initializeWidget();

    await service.openSubmitIdeaFlow();

    expect(flowMocks.showDialogInThisWindow).not.toHaveBeenCalled();
    expect(flowMocks.gatherDetailsForConsent).not.toHaveBeenCalled();
    expect(logsWereRead()).toBe(false);
    expect(flowMocks.gatherAlwaysSentDetails).toHaveBeenCalledWith('Idea');
    expect(spaceApi.show).toHaveBeenCalledWith(SUBMIT_IDEA_KEY);
  });

  it('pending data is per form', async () => {
    const { service, openForm, customOnSubmit, submit, closeForm } = await initializeWidget();
    await service.openReportIssueFlow();

    await service.openSubmitIdeaFlow();
    expect(openForm(SUBMIT_IDEA_KEY)).toBe('');
    const ideaCustom = customOnSubmit(SUBMIT_IDEA_KEY);
    expect(ideaCustom).not.toHaveProperty('Registered user');
    expect(ideaCustom['Feedback type']).toBe('Idea');
    submit(SUBMIT_IDEA_KEY, '');
    closeForm(SUBMIT_IDEA_KEY);

    const reportCustom = customOnSubmit(REPORT_ISSUE_KEY);
    expect(reportCustom['Registered user']).toBe('Registered Name');
    expect(reportCustom['Feedback type']).toBe('BugReport');

    closeForm(REPORT_ISSUE_KEY);
    expect(customOnSubmit(REPORT_ISSUE_KEY)).toEqual({});
  });

  it('beforeSubmit with nothing pending sends {}', async () => {
    const { customOnSubmit, openForm } = await initializeWidget();

    expect(openForm(REPORT_ISSUE_KEY)).toBe('');
    expect(customOnSubmit(REPORT_ISSUE_KEY)).toEqual({});
  });

  it('logs arriving just after 3 s (a main-side read hit its limit) are kept', async () => {
    const sendCommandDefault = flowMocks.sendCommand.getMockImplementation();
    flowMocks.sendCommand.mockImplementation(async (command: string) => {
      if (command !== 'platform.getFeedbackLogs') return sendCommandDefault?.(command);
      return new Promise((resolve) => {
        setTimeout(() => resolve({ log: 'log text' }), 3100);
      });
    });
    const { service, customOnSubmit } = await initializeWidget();

    const flow = service.openReportIssueFlow();
    await vi.waitFor(() => expect(logsWereRead()).toBe(true));
    await vi.advanceTimersByTimeAsync(3100);
    await flow;

    expect(customOnSubmit(REPORT_ISSUE_KEY).Log).toBe('log text');
  });

  it('canceled flow: a consented entry whose form never closed is not sent', async () => {
    const { service, openForm, customOnSubmit } = await initializeWidget();
    // Consented, but the form's `close` never fired, so its entry is still pending
    await service.openReportIssueFlow();

    flowMocks.showDialogInThisWindow.mockResolvedValue(undefined);
    await service.openReportIssueFlow();

    expect(customOnSubmit(REPORT_ISSUE_KEY)).toEqual({});
    expect(openForm(REPORT_ISSUE_KEY)).toBe('');
  });

  it('open form fails to close: no dialog, no report form, the flow ends', async () => {
    const { service, spaceApi, widgetApi, openForm } = await initializeWidget();
    const { logger } = await import('@shared/services/logger.service');
    openForm(SUBMIT_IDEA_KEY);
    widgetApi.close.mockRejectedValueOnce(new Error('close failed'));

    await service.openReportIssueFlow();

    expect(widgetApi.close).toHaveBeenCalledTimes(1);
    expect(flowMocks.showDialogInThisWindow).not.toHaveBeenCalled();
    expect(spaceApi.show).not.toHaveBeenCalledWith(REPORT_ISSUE_KEY);
    expect(logger.warn).toHaveBeenCalledWith(
      'Not opening "Report a problem": the open feedback form could not be closed',
    );

    // The flow is no longer pending, so the next request goes ahead once the form closes
    await service.openReportIssueFlow();
    expect(flowMocks.showDialogInThisWindow).toHaveBeenCalledTimes(1);
  });

  it.each<['report' | 'idea', string]>([
    ['report', REPORT_ISSUE_KEY],
    ['idea', SUBMIT_IDEA_KEY],
  ])(
    'submit after close (%s): the registration email is not recorded',
    async (formKind, apiKey) => {
      localStorage.setItem(LAST_TYPED_EMAIL_KEY, TYPED_EMAIL);
      const { service, openForm, submit, closeForm } = await initializeWidget();
      if (formKind === 'report') await service.openReportIssueFlow();
      else await service.openSubmitIdeaFlow();
      openForm(apiKey);

      // Usersnap may fire `close` before `submit`, which removes the form's pending entry
      closeForm(apiKey);
      submit(apiKey, REGISTRATION_EMAIL);

      expect(localStorage.getItem(LAST_TYPED_EMAIL_KEY)).toBeNull();
    },
  );

  it('form fails to open: its pending entry is removed', async () => {
    const { service, widgetApi, openForm, customOnSubmit } = await initializeWidget();
    widgetApi.open.mockRejectedValueOnce(new Error('open failed'));

    await service.openReportIssueFlow();

    expect(widgetApi.open).toHaveBeenCalledTimes(1);
    expect(customOnSubmit(REPORT_ISSUE_KEY)).toEqual({});
    expect(openForm(REPORT_ISSUE_KEY)).toBe('');
  });

  it('gathering the details for consent fails: the next trigger shows the dialog', async () => {
    flowMocks.gatherDetailsForConsent.mockRejectedValueOnce(new Error('gather failed'));
    const { service } = await initializeWidget();

    await expect(service.openReportIssueFlow()).rejects.toThrow('gather failed');
    expect(flowMocks.showDialogInThisWindow).not.toHaveBeenCalled();

    await service.openReportIssueFlow();
    expect(flowMocks.showDialogInThisWindow).toHaveBeenCalledTimes(1);
  });

  it('submit records a typed address; the registration email or empty removes the record', async () => {
    const { service, submit } = await initializeWidget();
    await service.openSubmitIdeaFlow();

    submit(SUBMIT_IDEA_KEY, ` ${TYPED_EMAIL} `);
    expect(localStorage.getItem(LAST_TYPED_EMAIL_KEY)).toBe(TYPED_EMAIL);

    submit(SUBMIT_IDEA_KEY, REGISTRATION_EMAIL.toUpperCase());
    expect(localStorage.getItem(LAST_TYPED_EMAIL_KEY)).toBeNull();

    submit(SUBMIT_IDEA_KEY, TYPED_EMAIL);
    expect(localStorage.getItem(LAST_TYPED_EMAIL_KEY)).toBe(TYPED_EMAIL);
    submit(SUBMIT_IDEA_KEY, '');
    expect(localStorage.getItem(LAST_TYPED_EMAIL_KEY)).toBeNull();
  });
});
