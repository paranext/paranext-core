import { beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  networkObjectSet: vi.fn(),
  openReportIssueFlow: vi.fn(async () => undefined),
  openSubmitIdeaFlow: vi.fn(async () => undefined),
  closeOpenUsersnapForm: vi.fn(async (): Promise<boolean> => true),
  isUsersnapFormCurrentlyOpen: vi.fn(() => false),
  loggerWarn: vi.fn(),
}));

vi.mock('@shared/services/network-object.service', () => ({
  networkObjectService: { set: mocks.networkObjectSet, get: vi.fn() },
  onDidCreateNetworkObject: vi.fn(() => vi.fn()),
  onDidDisposeNetworkObject: vi.fn(() => vi.fn()),
}));
vi.mock('@renderer/services/usersnap.service', () => ({
  openReportIssueFlow: mocks.openReportIssueFlow,
  openSubmitIdeaFlow: mocks.openSubmitIdeaFlow,
  closeOpenUsersnapForm: mocks.closeOpenUsersnapForm,
  isUsersnapFormCurrentlyOpen: mocks.isUsersnapFormCurrentlyOpen,
}));
vi.mock('@shared/services/logger.service', () => ({
  logger: { debug: vi.fn(), error: vi.fn(), info: vi.fn(), warn: mocks.loggerWarn },
}));

/** The shard object the window registered, which is what the main process's router calls into */
function registeredShard() {
  return mocks.networkObjectSet.mock.calls[0][1];
}

describe('Usersnap service shard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.networkObjectSet.mockResolvedValue({ dispose: vi.fn() });
    // A renderer receives its window id as a string query parameter
    globalThis.windowId = '1';
  });

  test('registers even when the Usersnap API never initialized', async () => {
    // The forms degrade internally to a warning the user can see. A shard that registered only on a
    // successful init would leave the router with nothing to route to, and the menu items would
    // fail with a routing error instead.
    const { startUsersnapServiceShard } = await import('@renderer/services/usersnap.service-shard');

    await startUsersnapServiceShard();

    expect(mocks.networkObjectSet).toHaveBeenCalled();
  });

  test('registers under this window’s scoped name so several windows can coexist', async () => {
    const { startUsersnapServiceShard } = await import('@renderer/services/usersnap.service-shard');

    await startUsersnapServiceShard();

    expect(mocks.networkObjectSet.mock.calls[0][0]).toBe('UsersnapService-1');
  });

  test('each command starts its own flow', async () => {
    const { startUsersnapServiceShard } = await import('@renderer/services/usersnap.service-shard');
    await startUsersnapServiceShard();

    await registeredShard().submitIdea();
    expect(mocks.openSubmitIdeaFlow).toHaveBeenCalledTimes(1);
    expect(mocks.openReportIssueFlow).not.toHaveBeenCalled();

    await registeredShard().reportIssue();
    expect(mocks.openReportIssueFlow).toHaveBeenCalledTimes(1);
  });

  test('reportIssue resolves before the dialog answers', async () => {
    // The flow waits on the user, which can outlast the router's request timeout
    mocks.openReportIssueFlow.mockReturnValueOnce(new Promise(() => {}));
    const { startUsersnapServiceShard } = await import('@renderer/services/usersnap.service-shard');
    await startUsersnapServiceShard();

    await expect(registeredShard().reportIssue()).resolves.toBeUndefined();
    expect(mocks.openReportIssueFlow).toHaveBeenCalledTimes(1);
  });

  test('reportIssue logs a failed flow instead of rejecting', async () => {
    mocks.openReportIssueFlow.mockRejectedValueOnce(new Error('flow failed'));
    const { startUsersnapServiceShard } = await import('@renderer/services/usersnap.service-shard');
    await startUsersnapServiceShard();

    await expect(registeredShard().reportIssue()).resolves.toBeUndefined();
    await vi.waitFor(() => expect(mocks.loggerWarn).toHaveBeenCalled());
  });

  test('closeOpenForm resolves to nothing, whether or not the form closed', async () => {
    // The command is typed to resolve to nothing; the service's success flag is for its own flows
    mocks.closeOpenUsersnapForm.mockResolvedValueOnce(false);
    const { startUsersnapServiceShard } = await import('@renderer/services/usersnap.service-shard');
    await startUsersnapServiceShard();

    await expect(registeredShard().closeOpenForm()).resolves.toBeUndefined();
    expect(mocks.closeOpenUsersnapForm).toHaveBeenCalledTimes(1);
  });

  test('reports the open-form flag as a boolean', async () => {
    mocks.isUsersnapFormCurrentlyOpen.mockReturnValue(true);
    const { startUsersnapServiceShard } = await import('@renderer/services/usersnap.service-shard');
    await startUsersnapServiceShard();

    await expect(registeredShard().isFormCurrentlyOpen()).resolves.toBe(true);
  });
});
