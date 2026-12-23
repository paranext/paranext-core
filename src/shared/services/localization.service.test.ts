import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dataProviderService } from '@shared/services/data-provider.service';
import { get as getProjectDataProvider } from '@shared/services/project-data-provider.service';
import { localizationService } from '@shared/services/localization.service';
import { logger } from '@shared/services/logger.service';

vi.mock('@shared/services/logger.service', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('@shared/services/data-provider.service', () => ({
  __esModule: true,
  dataProviderService: { get: vi.fn() },
}));

vi.mock('@shared/services/project-data-provider.service', () => ({
  __esModule: true,
  get: vi.fn(),
}));

const getLocalizedString = vi.fn();
const getSetting = vi.fn();
/** Disposes whichever provider the service last resolved, so a test can start from a fresh one */
let disposeResolvedProvider: (() => void) | undefined;
const captureDispose = (handler: () => void) => {
  disposeResolvedProvider = handler;
  return () => true;
};

beforeEach(() => {
  // The service is a module singleton that keeps its provider between tests; drop it so every test
  // resolves its own
  disposeResolvedProvider?.();
  vi.resetAllMocks();
  // Only the members `getLocalizedProjectTitle` reaches are provided
  /* eslint-disable no-type-assertion/no-type-assertion */
  vi.mocked(dataProviderService.get).mockResolvedValue({
    getLocalizedString,
    onDidDispose: captureDispose,
  } as never);
  vi.mocked(getProjectDataProvider).mockResolvedValue({ getSetting } as never);
  /* eslint-enable no-type-assertion/no-type-assertion */
  getLocalizedString.mockResolvedValue('Character Inventory: {projectName}');
  getSetting.mockResolvedValue('WEB');
});

describe('getLocalizedProjectTitle', () => {
  it("formats the localized title with the project's short name", async () => {
    await expect(
      localizationService.getLocalizedProjectTitle({
        localizeKey: '%webView_characterInventory_title%',
        projectId: 'abc123',
      }),
    ).resolves.toBe('Character Inventory: WEB');
    expect(getProjectDataProvider).toHaveBeenCalledWith('platform.base', 'abc123');
    expect(getSetting).toHaveBeenCalledWith('platform.name');
  });

  it('passes the locales and extra replacements through', async () => {
    getLocalizedString.mockResolvedValue('Resultados ({resultsCount}): {projectName}');
    await expect(
      localizationService.getLocalizedProjectTitle({
        localizeKey: '%webView_checkResultsList_title%',
        projectId: 'abc123',
        replacements: { resultsCount: 3 },
        locales: ['es'],
      }),
    ).resolves.toBe('Resultados (3): WEB');
    expect(getLocalizedString).toHaveBeenCalledWith({
      localizeKey: '%webView_checkResultsList_title%',
      locales: ['es'],
    });
  });

  it.each([
    ['empty', ''],
    ['whitespace-only', '   '],
  ])('shows the project id when the short name is %s', async (_description, projectName) => {
    getSetting.mockResolvedValue(projectName);
    await expect(
      localizationService.getLocalizedProjectTitle({
        localizeKey: '%webView_characterInventory_title%',
        projectId: 'abc123',
      }),
    ).resolves.toBe('Character Inventory: abc123');
  });

  it.each([
    [
      'the project cannot be found',
      () => vi.mocked(getProjectDataProvider).mockRejectedValue(new Error('No such project')),
    ],
    [
      'the name cannot be read',
      () => getSetting.mockRejectedValue(new Error('Setting unavailable')),
    ],
  ])('shows the project id when %s', async (_description, failLookup) => {
    failLookup();
    await expect(
      localizationService.getLocalizedProjectTitle({
        localizeKey: '%webView_characterInventory_title%',
        projectId: 'abc123',
      }),
    ).resolves.toBe('Character Inventory: abc123');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('abc123'));
  });

  describe('with a saved WebView', () => {
    it('uses the saved title when the name cannot be read', async () => {
      vi.mocked(getProjectDataProvider).mockRejectedValue(new Error('No such project'));
      await expect(
        localizationService.getLocalizedProjectTitle({
          localizeKey: '%webView_characterInventory_title%',
          projectId: 'abc123',
          savedWebView: { projectId: 'abc123', title: 'Character Inventory: WEB' },
        }),
      ).resolves.toBe('Character Inventory: WEB');
    });

    it('uses the saved title when both lookups fail', async () => {
      getSetting.mockRejectedValue(new Error('Setting unavailable'));
      getLocalizedString.mockRejectedValue(new Error('Localization unavailable'));
      await expect(
        localizationService.getLocalizedProjectTitle({
          localizeKey: '%webView_characterInventory_title%',
          projectId: 'abc123',
          savedWebView: { projectId: 'abc123', title: 'Character Inventory: WEB' },
        }),
      ).resolves.toBe('Character Inventory: WEB');
    });

    it('prefers the name it reads over the saved title', async () => {
      getSetting.mockResolvedValue('WEB2');
      await expect(
        localizationService.getLocalizedProjectTitle({
          localizeKey: '%webView_characterInventory_title%',
          projectId: 'abc123',
          savedWebView: { projectId: 'abc123', title: 'Character Inventory: WEB' },
        }),
      ).resolves.toBe('Character Inventory: WEB2');
    });

    it.each([
      ['blank', ''],
      ['missing', undefined],
    ])(
      'shows the project id for a %s name rather than the saved title',
      async (_description, projectName) => {
        getSetting.mockResolvedValue(projectName);
        await expect(
          localizationService.getLocalizedProjectTitle({
            localizeKey: '%webView_characterInventory_title%',
            projectId: 'abc123',
            savedWebView: { projectId: 'abc123', title: 'Character Inventory: WEB' },
          }),
        ).resolves.toBe('Character Inventory: abc123');
      },
    );

    it.each([
      ['was saved for another project', { projectId: 'def456', title: 'Character Inventory: OLD' }],
      ['was saved with no project', { title: 'Character Inventory' }],
      ['has no title', { projectId: 'abc123' }],
      ['has a blank title', { projectId: 'abc123', title: '  ' }],
    ])(
      'shows the project id when the name cannot be read and the saved WebView %s',
      async (_description, savedWebView) => {
        vi.mocked(getProjectDataProvider).mockRejectedValue(new Error('No such project'));
        await expect(
          localizationService.getLocalizedProjectTitle({
            localizeKey: '%webView_characterInventory_title%',
            projectId: 'abc123',
            savedWebView,
          }),
        ).resolves.toBe('Character Inventory: abc123');
      },
    );
  });

  it('shows the key when it has no localization', async () => {
    getLocalizedString.mockResolvedValue('%extension_missingTitle%');
    await expect(
      localizationService.getLocalizedProjectTitle({
        localizeKey: '%extension_missingTitle%',
        projectId: 'abc123',
      }),
    ).resolves.toBe('%extension_missingTitle%');
  });

  it('falls back to just the project name when the format lookup fails', async () => {
    getLocalizedString.mockRejectedValue(new Error('Localization unavailable'));
    await expect(
      localizationService.getLocalizedProjectTitle({
        localizeKey: '%webView_characterInventory_title%',
        projectId: 'abc123',
      }),
    ).resolves.toBe('WEB');
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('%webView_characterInventory_title%'),
    );
  });

  it('resolves to the project id when both lookups fail', async () => {
    getSetting.mockRejectedValue(new Error('Setting unavailable'));
    getLocalizedString.mockRejectedValue(new Error('Localization unavailable'));
    await expect(
      localizationService.getLocalizedProjectTitle({
        localizeKey: '%webView_characterInventory_title%',
        projectId: 'abc123',
      }),
    ).resolves.toBe('abc123');
  });
});

describe('provider re-arm', () => {
  it('resolves the new provider after the old one is disposed', async () => {
    const firstGetLocalizedString = vi.fn().mockResolvedValue('first');
    const secondGetLocalizedString = vi.fn().mockResolvedValue('second');
    // Only the members the service reaches are provided
    /* eslint-disable no-type-assertion/no-type-assertion */
    vi.mocked(dataProviderService.get)
      .mockResolvedValueOnce({
        getLocalizedString: firstGetLocalizedString,
        onDidDispose: captureDispose,
      } as never)
      .mockResolvedValueOnce({
        getLocalizedString: secondGetLocalizedString,
        onDidDispose: captureDispose,
      } as never);
    /* eslint-enable no-type-assertion/no-type-assertion */

    await expect(localizationService.getLocalizedString({ localizeKey: '%a%' })).resolves.toBe(
      'first',
    );
    // A resolved provider stays cached until it is disposed
    await expect(localizationService.getLocalizedString({ localizeKey: '%a%' })).resolves.toBe(
      'first',
    );
    expect(dataProviderService.get).toHaveBeenCalledTimes(1);

    disposeResolvedProvider?.();

    await expect(localizationService.getLocalizedString({ localizeKey: '%a%' })).resolves.toBe(
      'second',
    );
    expect(dataProviderService.get).toHaveBeenCalledTimes(2);
  });
});
