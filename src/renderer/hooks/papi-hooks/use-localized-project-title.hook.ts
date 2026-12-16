import { useLocalizedStrings } from '@renderer/hooks/papi-hooks/use-localized-strings-hook';
import { useProjectDataProviderState } from '@renderer/hooks/papi-hooks/use-project-data-provider.hook';
import { useProjectSetting } from '@renderer/hooks/papi-hooks/use-project-setting.hook';
import type { UpdateWebViewDefinition } from '@shared/models/web-view.model';
import type { LocalizedProjectTitleOptions } from '@shared/services/localization.service-model';
import { formatProjectTitle } from 'platform-bible-utils';
import { useEffect, useMemo } from 'react';

/**
 * Builds a localized title for something scoped to one project, such as a WebView's tab, and keeps
 * it up to date as the project's short name (its `platform.name` setting) or the interface language
 * changes. `{projectName}` in the localized format is replaced with the project's short name, or
 * with the project id when the name cannot be read or is blank.
 *
 * Pass the WebView's `updateWebViewDefinition` to have the hook set the tab's title whenever it
 * changes. Leave it out to set the title yourself, for example to add to it or to update other
 * properties in the same call.
 *
 * If the first lookup of the project's data provider fails, the title shows the project id, even on
 * a tab that was restored with a saved title. The lookup is not retried until the WebView reloads
 * or its project changes (PT-4515).
 *
 * This is the WebView counterpart of `papi.localization.getLocalizedProjectTitle`, which a WebView
 * provider uses to give the tab its title on open. It takes the same options, except `locales` (the
 * title follows the interface languages), `savedWebView` (a WebView reads its project's name live,
 * so it has no use for a saved title), and a `projectId` that may be `undefined`. When their
 * lookups succeed, both produce the same title, so the tab does not change when the WebView takes
 * over.
 *
 * @example
 *
 * ```tsx
 * // With `"%myExtension_tabTitle%": "My Tool: {projectName}"` contributed
 * useLocalizedProjectTitle({
 *   localizeKey: '%myExtension_tabTitle%',
 *   projectId,
 *   updateWebViewDefinition,
 * });
 * ```
 *
 * @param options What to title; see `LocalizedProjectTitleOptions`. With no `projectId` there is no
 *   title, so leave it `undefined` while a replacement is still loading. The options need not be
 *   stable: changing `replacements` triggers no lookups.
 * @returns The formatted title, or `undefined` while loading or with no `projectId`; keep the
 *   current title until it is defined.
 */
export function useLocalizedProjectTitle({
  localizeKey,
  projectId,
  replacements,
  updateWebViewDefinition,
}: Omit<LocalizedProjectTitleOptions, 'projectId' | 'locales' | 'savedWebView'> & {
  projectId: string | undefined;
  /** The WebView's `updateWebViewDefinition`, to set its tab's title to this one */
  updateWebViewDefinition?: UpdateWebViewDefinition;
}): string | undefined {
  // `useProjectSetting(projectId, ...)` alone would answer a project switch with the previous
  // project's name until the new provider arrives, and stay loading forever if it never does
  const pdpState = useProjectDataProviderState('platform.base', projectId);
  const pdp = pdpState.status === 'ready' ? pdpState.networkObject : undefined;
  const [projectName, , , isProjectNameLoading] = useProjectSetting(pdp, 'platform.name', '');

  const localizeKeys = useMemo(() => [localizeKey], [localizeKey]);
  const [localizedStrings, isLocalizedStringsLoading] = useLocalizedStrings(localizeKeys);
  const titleFormat = localizedStrings[localizeKey];

  let title: string | undefined;
  // `titleFormat` is missing for one render after `localizeKey` changes, while the strings still
  // belong to the previous key
  if (projectId && titleFormat && !isLocalizedStringsLoading) {
    if (pdpState.status === 'unavailable')
      title = formatProjectTitle(titleFormat, projectId, undefined, replacements);
    else if (pdpState.status === 'ready' && !isProjectNameLoading)
      title = formatProjectTitle(titleFormat, projectId, projectName, replacements);
  }

  useEffect(() => {
    if (title !== undefined) updateWebViewDefinition?.({ title });
  }, [title, updateWebViewDefinition]);

  return title;
}

export default useLocalizedProjectTitle;
