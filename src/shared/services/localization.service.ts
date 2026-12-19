import { dataProviderService } from '@shared/services/data-provider.service';
import {
  ILocalizationService,
  LocalizedProjectTitleOptions,
  localizationServiceProviderName,
  localizationServiceObjectToProxy,
} from '@shared/services/localization.service-model';
import {
  createCachedInitializer,
  createSyncProxyForAsyncObject,
  formatProjectTitle,
  getErrorMessage,
  getLocalizedIdFromBookNumber,
  getSavedProjectTitle,
} from 'platform-bible-utils';
import { get as getProjectDataProvider } from '@shared/services/project-data-provider.service';
import { logger } from '@shared/services/logger.service';

let dataProvider: ILocalizationService | undefined;

/**
 * Cached resolution of the localization data provider, re-armed when it is disposed.
 *
 * The extension host hosts it, so `platform.restartExtensionHost` disposes it and revokes this
 * process's proxy to it. Without the re-arm, main and the renderers would keep calling that revoked
 * proxy until the app is relaunched. `theme-data.service.ts` explains the mechanism in full,
 * including why the `onDidDispose` unsubscriber is not kept.
 */
let initialize = createCachedInitializer(initializeLocalizationService);

async function initializeLocalizationService(): Promise<void> {
  const provider = await dataProviderService.get(localizationServiceProviderName);
  if (!provider) throw new Error('Localization service undefined');
  dataProvider = provider;
  provider.onDidDispose(() => {
    dataProvider = undefined;
    initialize = createCachedInitializer(initializeLocalizationService);
  });
}

export const localizationService = createSyncProxyForAsyncObject<ILocalizationService>(
  async () => {
    await initialize();
    if (!dataProvider) throw new Error('Localization service undefined');
    return dataProvider;
  },
  {
    ...localizationServiceObjectToProxy,
    getLocalizedIdFromBookNumber(bookNum: number, localizationLanguage: string): Promise<string> {
      return getLocalizedIdFromBookNumber(
        bookNum,
        localizationLanguage,
        ({ localizeKey, ...options }) =>
          localizationService.getLocalizedString({
            ...options,
            localizeKey: `%${localizeKey}%`,
          }),
      );
    },
    async getLocalizedProjectTitle({
      localizeKey,
      projectId,
      replacements,
      locales,
      savedWebView,
    }: LocalizedProjectTitleOptions): Promise<string> {
      // `nameLookup` is `undefined` only when the name could not be read
      const [nameLookup, titleFormat] = await Promise.all([
        (async () => {
          try {
            const pdp = await getProjectDataProvider('platform.base', projectId);
            return { projectName: await pdp.getSetting('platform.name') };
          } catch (e) {
            logger.warn(`Could not read the name of project ${projectId}: ${getErrorMessage(e)}`);
            return undefined;
          }
        })(),
        (async () => {
          try {
            return await localizationService.getLocalizedString({ localizeKey, locales });
          } catch (e) {
            logger.warn(`Could not localize project title ${localizeKey}: ${getErrorMessage(e)}`);
            return '{projectName}';
          }
        })(),
      ]);

      // A blank name is the project's own answer, so only a failed read falls back to the saved title
      const savedTitle = nameLookup ? undefined : getSavedProjectTitle(savedWebView, projectId);
      if (savedTitle) return savedTitle;

      return formatProjectTitle(titleFormat, projectId, nameLookup?.projectName, replacements);
    },
  },
);

export default localizationService;
