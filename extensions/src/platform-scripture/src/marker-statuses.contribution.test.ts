import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

// Markers have no statuses, as in Paratext 9: a marker is judged only against the stylesheet. The
// Markers inventory once saved approvals under these names, which nothing read.
const MARKER_STATUS_SETTINGS = [
  'platformScripture.validMarkers',
  'platformScripture.invalidMarkers',
];

type ProjectSettingsGroup = { properties: Record<string, unknown> };
type LocalizedStringsFile = { localizedStrings: Record<string, Record<string, string>> };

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

  it('have no strings in any language', () => {
    const { localizedStrings }: LocalizedStringsFile = JSON.parse(
      readContribution('localizedStrings.json'),
    );
    const keys = Object.values(localizedStrings).flatMap((strings) => Object.keys(strings));

    expect(keys.filter((key) => /_(in)?validMarkers_/.test(key))).toEqual([]);
  });
});
