import { describe, expect, it } from 'vitest';
import type { LocalizeKey, LocalizedStringValue } from 'platform-bible-utils';
import { isLocalizeKey } from 'platform-bible-utils';
import {
  getExtensionContributedStrings,
  getExtensionLocaleTags,
  getExtensionLocalizationMetadata,
  getShippedLocaleTags,
  readShippedLocale,
  readShippedLocalizationMetadata,
} from '@node/utils/locale-assets.test-utils';

// Guards against a shipped locale re-hardcoding the literal product name where en.json uses the
// {%product_name%} placeholder — formatReplacementString only substitutes the name where the
// placeholder is present, so a hardcoded name in a translation never reflects a product rename and
// stays wrong until someone notices it by eye. Covers both the platform shell's own locale assets
// and the string tables bundled extensions contribute — an extension's `contributions/
// localizedStrings.json` is just as shipping a source as the shell's own `assets/localization/`.

const PRODUCT_NAME_PLACEHOLDER = '{%product_name%}';

const englishStrings: Record<string, LocalizedStringValue> = {
  ...readShippedLocale('en'),
  ...getExtensionContributedStrings('en'),
};
const englishProductName = englishStrings['%product_name%'];

// A deprecated key is retired and superseded (the shell's metadata.json, or an extension
// contribution's own inline `metadata` block, names the replacement) — it is no longer shown to a
// production user, so a stale or hardcoded translation under it is not a live defect. Checking it
// anyway would mean this test and its translators never stop maintaining text nobody sees.
const deprecatedKeys = new Set([
  ...Object.entries(readShippedLocalizationMetadata())
    .filter(([, entry]) => entry?.deprecationInfo)
    .map(([key]) => key),
  ...Object.entries(getExtensionLocalizationMetadata())
    .filter(([, entry]) => entry?.deprecationInfo)
    .map(([key]) => key),
]);

const keysExpectingPlaceholder = Object.entries(englishStrings)
  .filter((entry): entry is [LocalizeKey, LocalizedStringValue] => {
    const [key, value] = entry;
    return (
      typeof value === 'string' &&
      value.includes(PRODUCT_NAME_PLACEHOLDER) &&
      !deprecatedKeys.has(key) &&
      isLocalizeKey(key)
    );
  })
  .map(([key]) => key);

const shippedLocaleTags = getShippedLocaleTags();
const shippedLocaleTagSet = new Set(shippedLocaleTags.map((tag) => tag.toLowerCase()));
const localesToCheck = shippedLocaleTags.filter((locale) => locale !== 'en');

// Locale blocks an extension contributes that the shell does NOT ship as a selectable UI language —
// mostly pre-Platform.Bible Paratext 9 translations imported wholesale, never vetted for this defect
// class. Nobody can select one of these today (no shipped assets/localization/<tag>.json backs it in
// the UI language picker), so a hardcoded name there is surfaced as a console warning below rather
// than a failing assertion. Deliberately NOT wrapped in `it()`/`describe()`: vitest requires every
// test to assert something, and nothing here is meant to fail a build.
const extraExtensionLocales = getExtensionLocaleTags().filter(
  (tag) => tag.toLowerCase() !== 'en' && !shippedLocaleTagSet.has(tag.toLowerCase()),
);

extraExtensionLocales.forEach((locale) => {
  const localeStrings = getExtensionContributedStrings(locale);
  keysExpectingPlaceholder.forEach((key) => {
    const value = localeStrings[key];
    // Not translated into this locale at all.
    if (value === undefined) return;
    if (value.includes(PRODUCT_NAME_PLACEHOLDER) || !value.includes(englishProductName)) return;

    // Informational only — see the comment on extraExtensionLocales above for why this can't fail.
    // eslint-disable-next-line no-console
    console.warn(
      `${locale} (not a shipped UI language) hardcodes "${englishProductName}" for "${key}" ` +
        `instead of ${PRODUCT_NAME_PLACEHOLDER}: ${JSON.stringify(value)}`,
    );
  });
});

describe('locale strings expecting {%product_name%}', () => {
  it('found English keys to check', () => {
    expect(englishProductName).toBeTruthy();
    expect(keysExpectingPlaceholder.length).toBeGreaterThan(0);
  });

  describe.each(localesToCheck)('%s.json', (locale) => {
    const localeStrings: Record<string, LocalizedStringValue> = {
      ...readShippedLocale(locale),
      ...getExtensionContributedStrings(locale),
    };

    it.each(keysExpectingPlaceholder)(
      'does not hardcode the product name in place of {%%product_name%%} for %s',
      (key) => {
        const value = localeStrings[key];
        // Not translated; the runtime falls back to the English value, which already has the
        // placeholder.
        if (value === undefined) return;

        if (!value.includes(PRODUCT_NAME_PLACEHOLDER) && !value.includes(englishProductName)) {
          // Missing the placeholder without hardcoding the name outright isn't necessarily wrong —
          // the translation may just be phrased differently — but it's worth a human looking at,
          // since en.json considers the product name relevant to this string.
          // eslint-disable-next-line no-console
          console.warn(
            `${locale}.json "${key}" does not use ${PRODUCT_NAME_PLACEHOLDER}, while en.json does. ` +
              `Verify the translation is current: ${JSON.stringify(value)}`,
          );
        }

        expect(value).not.toContain(englishProductName);
      },
    );
  });
});
