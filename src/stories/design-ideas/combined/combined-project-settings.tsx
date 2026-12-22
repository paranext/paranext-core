/**
 * The Project Settings tab, as the project ☰ menu's Project ▸ Project settings opens it
 * (`platform.openProjectSettingsForWebView`): the Settings tab limited to the open project,
 * floating over the window as `openSettingsTab` floats it (1000 × 600).
 *
 * Built from the app's own parts: the `Setting` control of each setting, in a `Card` per settings
 * group as `ProjectOrOtherSettingsList` lays them out, with the tab's and the list's styles; the
 * project settings the core and Platform Scripture contribute, with hidden ones removed as
 * `SettingsTab` removes them; and `getSettingLock` for which settings are read-only, and why. What
 * the app reads from the project data provider is the sketch's own: each project's values are kept
 * in memory for the session, and its locks come from the sample data (a project on the server is
 * registered; only an administrator, as the strip's role, administers it).
 */
import { Canon } from '@sillsdev/scripture';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  TooltipProvider,
} from 'platform-bible-react';
import type { ProjectSettingsContribution, ProjectSettingsGroup } from 'platform-bible-utils';
import type { ProjectSettingNames } from 'papi-shared-types';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  type ProjectSettingValues,
  Setting,
} from '@renderer/components/settings-tabs/settings-components/setting.component';
import {
  getSettingLock,
  SETTING_LOCK_REASON_KEYS,
} from '@renderer/components/settings-tabs/settings-components/setting-lock.util';
import '@renderer/components/settings-tabs/settings-tab.component.scss';
import '@renderer/components/settings-tabs/settings-components/project-or-other-settings-list.component.scss';
import scriptureProjectSettings from '../../../../extensions/src/platform-scripture/contributions/projectSettings.json';
import { getLocalizedStrings } from '../../../../.storybook/localization.utils';
import { type CurrentAppShellTab, toRcDockTab } from '../../platform/current-app-shell';
import type { UnifiedItem } from '../home-unified.component';
import { useCurrentProjectId, useModelTextChoice } from '../unified-designs.stories';
import type { CombinedBet } from './combined-bet.model';
import { useRole } from './combined-design-options';
import { useCombinedEditor } from './combined-editor.context';
import { getItemBookIds } from './combined-project-books';
import { markProjectChanged } from './combined-project-changes';

/**
 * The core's project settings. The renderer webpack config drops any request naming an
 * `extension-host/` path (see the `IgnorePlugin` in `webpack.config.base.ts`), so this goes through
 * a context rooted at that folder, as `current-app-menus` reads the core menus. `require.context`
 * is webpack-only and not in the Node types.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any, no-type-assertion/no-type-assertion
const extensionHostContext = (require as any).context(
  '../../../extension-host',
  true,
  /^\.\/data\/core-project-settings-info\.data\.ts$/,
) as (key: string) => { platformProjectSettings: ProjectSettingsContribution };
const { platformProjectSettings } = extensionHostContext(
  './data/core-project-settings-info.data.ts',
);

/** The project ☰ menu's Project settings entry runs this, as in the app. */
const OPEN_PROJECT_SETTINGS_COMMAND = 'platform.openProjectSettingsForWebView';
const TAB_ID = 'combined-project-settings-tab';
const TAB_GROUP = 'combined-project-settings';
/** `openSettingsTab`'s floating size. */
const FLOAT_SIZE = { width: 1000, height: 600 };

/** The groups a Paratext project gets: the core's, then Platform Scripture's. */
const CONTRIBUTED_GROUPS: readonly ProjectSettingsGroup[] = [
  platformProjectSettings,
  // The JSON's `default` values are typed by the JSON, not by the contribution's schema.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  scriptureProjectSettings as ProjectSettingsContribution,
].flat();

const LOCK_REASON_KEYS = Object.values(SETTING_LOCK_REASON_KEYS);

/** The keys each group's labels and descriptions are localized from. */
const GROUP_STRING_KEYS = CONTRIBUTED_GROUPS.flatMap((group) => [
  group.label,
  ...(group.description ? [group.description] : []),
  ...Object.values(group.properties).flatMap((property) => [
    property.label,
    ...(property.description ? [property.description] : []),
  ]),
]);

const STRINGS = getLocalizedStrings([
  '%settings_title_projectSettings%',
  ...LOCK_REASON_KEYS,
  ...GROUP_STRING_KEYS,
]);
const localize = (key: string) => STRINGS[key] ?? key;

/** The groups as the tab shows them: localized, with hidden settings and empty groups removed. */
const SHOWN_GROUPS = CONTRIBUTED_GROUPS.map((group) => ({
  label: localize(group.label),
  description: group.description ? localize(group.description) : undefined,
  properties: Object.entries(group.properties)
    .filter(([, property]) => !property.isHidden)
    .map(([key, property]) => ({
      // The contributions' keys are project setting names.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      key: key as ProjectSettingNames,
      label: localize(property.label),
      description: property.description ? localize(property.description) : undefined,
      isReadOnly: property.isReadOnly,
    })),
})).filter((group) => group.properties.length > 0);

/** `platformScripture.booksPresent`: one `1` or `0` per book of the canon, in canon order. */
function booksPresentOf(itemId: string): string {
  const bookIds = getItemBookIds(itemId) ?? [];
  return Canon.allBookIds.map((bookId) => (bookIds.includes(bookId) ? '1' : '0')).join('');
}

/** A project's settings as its data provider would read them, from the sample data. */
function sampleValues(item: UnifiedItem): Readonly<Record<string, ProjectSettingValues>> {
  return {
    'platform.name': item.shortName,
    'platform.fullName': item.fullName,
    'platform.language': item.language,
    'platform.isEditable': true,
    'platform.isPublished': false,
    'platformScripture.booksPresent': booksPresentOf(item.id),
    'platformScripture.versification': 4,
    'platformScripture.validCharacters': '',
    'platformScripture.invalidCharacters': '',
    'platformScripture.repeatableWords': '',
    'platformScripture.nonRepeatableWords': '',
    'platformScripture.validMarkers': '',
    'platformScripture.invalidMarkers': '',
    'platformScripture.validPunctuation': '',
    'platformScripture.invalidPunctuation': '',
    'platformScripture.chapterVerseSeparator': ':',
    'platformScripture.verseRangeSeparator': '-',
    'platformScripture.defaultFootnoteCaller': '+',
    'platformScripture.defaultCrossRefCaller': '-',
  };
}

/** The settings changed in the tab, by project and setting, kept for the session. */
let changedValues: Readonly<Record<string, Readonly<Record<string, ProjectSettingValues>>>> = {};
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getChangedValues = () => changedValues;

function setValue(projectId: string, key: string, value: ProjectSettingValues) {
  changedValues = {
    ...changedValues,
    [projectId]: { ...changedValues[projectId], [key]: value },
  };
  listeners.forEach((listener) => listener());
  markProjectChanged();
}

/** The Settings tab limited to the open project (`SettingsTab`'s `projectIdToLimitSettings`). */
function ProjectSettingsTab() {
  const projectId = useCurrentProjectId();
  const { items } = useModelTextChoice();
  const role = useRole();
  const changed = useSyncExternalStore(subscribe, getChangedValues);
  const item = items.find((candidate) => candidate.id === projectId);
  const values = useMemo(
    () => (item ? { ...sampleValues(item), ...changed[item.id] } : {}),
    [item, changed],
  );
  if (!item) return undefined;
  const locks = {
    isPublished: false,
    isRegistered: !item.isLocalOnly,
    isCurrentUserAdministrator: !!item.isAdmin && role === 'administrator',
  };
  return (
    <TooltipProvider>
      <div className="project-settings-tab tw:h-full tw:bg-background">
        {SHOWN_GROUPS.map((group) => (
          <Card key={group.label + item.id} className="card project-or-settings-list">
            <CardHeader>
              <CardTitle>{group.label}</CardTitle>
              {group.description && <CardDescription>{group.description}</CardDescription>}
            </CardHeader>
            <CardContent>
              {group.properties.map((property) => {
                const { isLocked, reasonKey } = getSettingLock(
                  property.key,
                  property.isReadOnly,
                  locks,
                );
                return (
                  <Setting
                    // A new project starts each control from its own value.
                    key={`${item.id}:${property.key}`}
                    settingKey={property.key}
                    label={property.label}
                    description={property.description}
                    setting={values[property.key]}
                    setSetting={async (value: ProjectSettingValues) =>
                      setValue(item.id, property.key, value)
                    }
                    isLoading={false}
                    validateProjectSetting={async () => true}
                    className="card-content"
                    readOnly={isLocked}
                    lockReason={reasonKey && localize(reasonKey)}
                  />
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>
    </TooltipProvider>
  );
}

const TAB: CurrentAppShellTab = {
  id: TAB_ID,
  tabTitle: localize('%settings_title_projectSettings%'),
  content: <ProjectSettingsTab />,
};

/** Opens the tab, floating, from the project ☰ menu's Project settings. */
function ProjectSettingsOpener() {
  const { onMainMenuCommand, placeTab } = useCombinedEditor();
  useEffect(
    () =>
      onMainMenuCommand(OPEN_PROJECT_SETTINGS_COMMAND, () =>
        placeTab(TAB_ID, toRcDockTab(TAB, TAB_GROUP), { kind: 'floating', ...FLOAT_SIZE }),
      ),
    [onMainMenuCommand, placeTab],
  );
  return undefined;
}

/** The Project Settings tab, for a story about a project's settings; it adds no tabs of its own. */
export const projectSettingsBet: CombinedBet = {
  id: 'projectSettings',
  name: 'Project settings',
  description:
    'The project ☰ menu’s Project ▸ Project settings opens the Settings tab for the open project, floating.',
  tabs: [],
  initialActiveTabIds: [],
  overlay: <ProjectSettingsOpener />,
};
