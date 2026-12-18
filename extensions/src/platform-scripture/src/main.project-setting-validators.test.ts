import { UnsubscriberAsyncList } from 'platform-bible-utils';
import { describe, expect, it, vi } from 'vitest';
import { activate } from './main';

// Activates the real `main.ts` to see which project settings it registers validators for. The
// modules that would drag in web views, data provider engines or services are replaced with inert
// stand-ins, as in `main.open-tool-refusal.test.ts`. Vitest hoists the `vi.mock` calls below above
// the imports, so `main.ts` loads against them.

const mocks = vi.hoisted(() => {
  /** Stands in for every class `main.ts` constructs; none of them is exercised here. */
  class Inert {}
  /**
   * Any PAPI member `main.ts` touches during activation that this test does not care about: every
   * property is another such member, and calling one resolves to an unsubscriber.
   */
  function makeInertApi(): unknown {
    const call = () => Promise.resolve(async () => true);
    return new Proxy(call, {
      get: (_target, property) => (property === 'then' ? undefined : makeInertApi()),
    });
  }
  return {
    Inert,
    makeInertApi,
    registerValidator: vi.fn<(settingName: string) => Promise<() => Promise<boolean>>>(
      async () => async () => true,
    ),
  };
});

vi.mock('@papi/backend', () => ({
  default: new Proxy(
    { projectSettings: { registerValidator: mocks.registerValidator } },
    {
      get: (target, property) =>
        Reflect.has(target, property) ? Reflect.get(target, property) : mocks.makeInertApi(),
    },
  ),
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('./checks-side-panel.web-view-provider', () => ({
  ChecksSidePanelWebViewProvider: mocks.Inert,
  checksSidePanelWebViewType: 'platformScripture.checksSidePanel',
}));
vi.mock('./checklist.web-view-provider', () => ({
  ChecklistWebViewProvider: mocks.Inert,
  markersChecklistWebViewType: 'platformScripture.markersChecklist',
}));
vi.mock('./find.web-view-provider', () => ({
  FindWebViewProvider: mocks.Inert,
  findWebViewType: 'platformScripture.find',
}));
vi.mock('./inventory.web-view-provider', () => ({ InventoryWebViewProvider: mocks.Inert }));
vi.mock('./manage-books.web-view-provider', () => ({
  ManageBooksWebViewProvider: mocks.Inert,
  MANAGE_BOOKS_WEB_VIEW_TYPE: 'platformScripture.manageBooks',
}));
vi.mock('./find/find-history.data-provider', () => ({
  FindHistoryDataProviderEngine: mocks.Inert,
}));
vi.mock('./project-data-provider/platform-scripture-extender-pdpe.model', () => ({
  SCRIPTURE_EXTENDER_PROJECT_INTERFACES: [],
}));
vi.mock('./project-data-provider/platform-scripture-finder-pdpe.model', () => ({
  SCRIPTURE_FINDER_PROJECT_INTERFACES: [],
}));
vi.mock('./project-data-provider/platform-scripture-extender-pdpef.model', () => ({
  SCRIPTURE_EXTENDER_PDPF_ID: 'extender',
  ScriptureExtenderProjectDataProviderEngineFactory: mocks.Inert,
}));
vi.mock('./project-data-provider/platform-scripture-finder.pdpef.model', () => ({
  SCRIPTURE_FINDER_PDPF_ID: 'finder',
  ScriptureFinderProjectDataProviderEngineFactory: mocks.Inert,
}));
vi.mock('./checks/extension-host-check-runner.service', () => ({
  checkHostingService: { initialize: vi.fn(async () => undefined), dispose: vi.fn() },
}));
vi.mock('./checks/check-aggregator.service', () => ({
  checkAggregatorService: { initialize: vi.fn(async () => undefined), dispose: vi.fn() },
  notifyCheckResultsInvalidated: vi.fn(),
}));
vi.mock('./recently-opened-projects.service', () => ({
  recentlyOpenedProjectsService: { initialize: vi.fn(async () => undefined), dispose: vi.fn() },
  RECENTLY_OPENED_PROJECTS_STORAGE_KEY: 'recentlyOpenedProjects',
}));

describe('project setting validators', () => {
  it('include none for marker statuses, since markers have none', async () => {
    // The stand-in context supplies only what `activate` reads.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const context = {
      name: 'platformScripture',
      executionToken: {},
      elevatedPrivileges: {},
      registrations: new UnsubscriberAsyncList('platformScripture-test'),
    } as never;

    await activate(context);
    const validatedSettings = mocks.registerValidator.mock.calls.map(
      ([settingName]) => settingName,
    );

    expect(validatedSettings).toEqual(
      expect.arrayContaining([
        'platformScripture.validCharacters',
        'platformScripture.invalidCharacters',
      ]),
    );
    expect(validatedSettings).not.toContain('platformScripture.validMarkers');
    expect(validatedSettings).not.toContain('platformScripture.invalidMarkers');
  });
});
