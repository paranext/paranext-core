import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

/**
 * The Punctuation inventory saves its statuses through the inventory data provider, under Paratext
 * 9's names. Platform.Bible's own names for them were read by nothing, so they are not
 * contributed.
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

  it('has no localized strings', () => {
    const stringKeyPart = settingName.replace('.', '_');
    expect(readContribution('localizedStrings.json')).not.toContain(stringKeyPart);
  });
});
