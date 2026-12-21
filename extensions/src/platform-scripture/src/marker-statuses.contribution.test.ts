import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

// Markers have no statuses, as in Paratext 9: a marker is judged only against the stylesheet. So
// neither setting should exist.
const MARKER_STATUS_SETTINGS = [
  'platformScripture.validMarkers',
  'platformScripture.invalidMarkers',
];

type ProjectSettingsGroup = { properties: Record<string, unknown> };
type LocalizedStringsFile = {
  metadata: Record<string, { deprecationInfo?: { message: string } }>;
  localizedStrings: Record<string, Record<string, string>>;
};

function readContribution(fileName: string): string {
  return readFileSync(path.resolve(__dirname, '../contributions', fileName), 'utf-8');
}

describe('marker statuses', () => {
  it('are not project settings', () => {
    // JSON.parse returns `any`, which assigns to the known shape of the contribution
    const groups: ProjectSettingsGroup[] = JSON.parse(readContribution('projectSettings.json'));
    const settingNames = groups.flatMap((group) => Object.keys(group.properties));

    expect(settingNames).toEqual(expect.arrayContaining(['platformScripture.validCharacters']));
    MARKER_STATUS_SETTINGS.forEach((name) => expect(settingNames).not.toContain(name));
  });

  // Other repositories may use a localized string key, so the settings' strings stay, deprecated
  it.each(
    MARKER_STATUS_SETTINGS.flatMap((name) =>
      ['label', 'description'].map(
        (part) => `%project_settings_${name.replace('.', '_')}_${part}%`,
      ),
    ),
  )('keep the string %s in English and Spanish, deprecated with no replacement', (key) => {
    const { metadata, localizedStrings }: LocalizedStringsFile = JSON.parse(
      readContribution('localizedStrings.json'),
    );

    expect(localizedStrings.en[key]).toBeTruthy();
    expect(localizedStrings.es[key]).toBeTruthy();
    expect(metadata[key]?.deprecationInfo?.message).toContain('no replacement');
  });
});
