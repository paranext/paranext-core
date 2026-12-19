import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

/**
 * The Punctuation inventory saves its statuses through the inventory data provider, under Paratext
 * 9's names. Nothing reads Platform.Bible's own names for them, so neither setting should exist.
 */
const OLD_SETTING_NAMES = [
  'platformScripture.validPunctuation',
  'platformScripture.invalidPunctuation',
];

function readContribution(fileName: string): string {
  return readFileSync(path.resolve(__dirname, '../contributions', fileName), 'utf-8');
}

describe.each(OLD_SETTING_NAMES)('the old punctuation status setting %s', (settingName) => {
  it('is not a contributed project setting', () => {
    expect(readContribution('projectSettings.json')).not.toContain(`"${settingName}"`);
  });

  // Other repositories may use a localized string key, so the setting's strings stay, deprecated
  it.each(['label', 'description'])(
    'keeps its %s string in English and Spanish, deprecated with no replacement',
    (part) => {
      const key = `%project_settings_${settingName.replace('.', '_')}_${part}%`;
      const {
        metadata,
        localizedStrings,
      }: {
        metadata: Record<string, { deprecationInfo?: { message: string } }>;
        localizedStrings: Record<string, Record<string, string>>;
      } = JSON.parse(readContribution('localizedStrings.json'));

      expect(localizedStrings.en[key]).toBeTruthy();
      expect(localizedStrings.es[key]).toBeTruthy();
      expect(metadata[key]?.deprecationInfo?.message).toContain('no replacement');
    },
  );
});
