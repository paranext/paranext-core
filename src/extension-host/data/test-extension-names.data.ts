/**
 * Manifest `name`s of the extensions the extension host loads only when "noisy dev mode" is
 * enabled, so their contributions never reach a production user.
 *
 * `.eslintrc.strict.js` exempts these extensions' folders from the localization rules, and
 * `test-extension-names.data.test.ts` fails if that list or this one stops matching the manifests.
 */
export const TEST_EXTENSION_NAMES: readonly string[] = [
  'cSharpProviderTest',
  'evil',
  'helloSomeone',
  'helloRock3',
  'quickVerse',
];
