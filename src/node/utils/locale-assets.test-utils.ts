import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { LanguageStrings, LocalizedStringDataContribution } from 'platform-bible-utils';

// Test-only helpers for reading the localization sources the running app actually loads: the
// platform shell's own assets in `assets/localization/` (locale files plus the `metadata.json`
// sidecar) and the `localizedStrings` contributions declared by bundled extensions in
// `extensions/src/`. Lives under src/node/ rather than src/shared/ because it touches the
// filesystem, so it is Node-process-only code. Named `.test-utils.ts` (not `.test.ts`) so vitest
// does not collect it as a suite.
//
// Sibling hand-rolled readers of the same contribution files, which these helpers deliberately do
// not replace because each asserts on one extension's own strings:
// extensions/src/platform-scripture-editor/src/localized-strings.test.ts and
// extensions/src/legacy-comment-manager/src/localized-strings.test.ts.
//
// Note: using resolve(__dirname, ...) instead of fileURLToPath(new URL(..., import.meta.url))
// because the tests that consume this run under jsdom, where import.meta.url does not have a file:
// scheme.
const LOCALIZATION_DIR = resolve(__dirname, '../../../assets/localization');
const EXTENSIONS_DIR = resolve(__dirname, '../../../extensions/src');

/**
 * Extensions the extension host loads only when "noisy dev mode" is enabled, so their contributions
 * never reach a production user. Mirrors `TEST_EXTENSION_NAMES` in
 * `src/extension-host/services/extension.service.ts`, matched on the manifest `name` field. Keys
 * that exist only in one of these must NOT count as shipped.
 */
export const DEV_ONLY_EXTENSION_NAMES: readonly string[] = [
  'c-sharp-provider-test',
  'evil',
  'helloSomeone',
  'helloRock3',
  'quickVerse',
];

/**
 * Reads and parses one JSON file, attributing a parse failure to the file that caused it. Without
 * this, a malformed asset surfaces as a bare `SyntaxError` naming no path, at the point a consuming
 * test file is collected.
 *
 * Generic in the parsed shape so a caller states the shape it expects once, in the variable's own
 * annotation, rather than asserting one — nothing here validates the file against `T`, so keep the
 * callers' shapes as loose as what they actually read.
 */
function readJsonFile<T>(path: string): T {
  const contents = readFileSync(path, 'utf8');
  try {
    return JSON.parse(contents);
  } catch (error) {
    throw new Error(`Could not parse JSON at ${path}: ${error}`);
  }
}

/**
 * Reads the locale tags that actually ship, from the real `assets/localization/` directory rather
 * than a hardcoded list, so a NEW locale added to the repo is picked up by consuming tests
 * automatically.
 *
 * @returns Shipped locale tags (e.g. `['en', 'es', 'fr']`), excluding the `metadata.json` sidecar.
 */
export function getShippedLocaleTags(): string[] {
  return readdirSync(LOCALIZATION_DIR)
    .filter((fileName) => fileName.endsWith('.json') && fileName !== 'metadata.json')
    .map((fileName) => fileName.replace(/\.json$/, ''));
}

/**
 * Reads one shipped locale asset.
 *
 * @param locale Locale tag whose asset to read (e.g. `'en'`).
 * @returns The locale's localization key/value pairs.
 */
export function readShippedLocale(locale: string): LanguageStrings {
  return readJsonFile<LanguageStrings>(resolve(LOCALIZATION_DIR, `${locale}.json`));
}

/**
 * Reads the shell's `metadata.json` sidecar, which holds each key's `fallbackKey` and
 * `deprecationInfo` rather than any localized value.
 *
 * @returns The metadata entry for each key that has one.
 */
export function readShippedLocalizationMetadata(): Record<
  string,
  { fallbackKey?: string; deprecationInfo?: { date: string; message: string } } | undefined
> {
  return readJsonFile(resolve(LOCALIZATION_DIR, 'metadata.json'));
}

/**
 * Reads the keys the shell's `metadata.json` sidecar redirects to an English value they can
 * actually resolve to, via `fallbackKey`. A key served entirely through a working redirect
 * localizes correctly while holding no value of its own in any locale file — the documented way to
 * retire a string without deleting its key.
 *
 * A redirect only counts when its target holds an English value of its own, because
 * `findLocalizationForFallbackLanguageAndOrKey` in
 * `src/extension-host/services/localization.service-host.ts` follows exactly one `fallbackKey` hop:
 * it looks the target up in the language data and stops, never consulting the target's own
 * metadata. So a redirect pointing at a missing key, or at another redirect, resolves to nothing
 * and the user sees the raw `%key%`. Chains and dangling targets both exist in `metadata.json`
 * today (`%submit%` → `%yes%` → `%confirm%`, where none of the three holds a value; and the
 * `%Paratext.*%` legacy-import targets, which exist nowhere in the repo), so counting a redirect by
 * its mere presence would let a missing English string pass as shipped.
 *
 * @param englishKeys Keys that hold an English value directly — `en.json` plus the `en` block of
 *   each production-loaded extension contribution.
 * @returns Every key whose `fallbackKey` redirect resolves to one of `englishKeys`.
 */
export function getFallbackRedirectedKeys(englishKeys: ReadonlySet<string>): Set<string> {
  const metadata = readShippedLocalizationMetadata();
  const keys = new Set<string>();
  Object.entries(metadata).forEach(([key, entry]) => {
    if (entry?.fallbackKey && englishKeys.has(entry.fallbackKey)) keys.add(key);
  });
  return keys;
}

/**
 * Reads the `localizedStrings` contribution file of every bundled extension a production user
 * actually loads, parsed. Shared by every extension-contribution reader below so the directory
 * walk, manifest resolution, and dev-only-extension exclusion live in one place.
 *
 * Each contribution's path comes from its manifest's `localizedStrings` field, matching what
 * `contribution.service.ts` loads at runtime, rather than assuming the conventional path — a
 * manifest pointing elsewhere would otherwise make this miss real shipping content, and an orphaned
 * file no manifest references would count content the app never loads.
 */
function readProductionExtensionContributions(): LocalizedStringDataContribution[] {
  return readdirSync(EXTENSIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const manifestPath = resolve(EXTENSIONS_DIR, entry.name, 'manifest.json');
      if (!existsSync(manifestPath)) return [];
      const manifest = readJsonFile<{ name?: string; localizedStrings?: string }>(manifestPath);
      // Not every extension contributes localized strings
      if (!manifest.localizedStrings) return [];
      // A key reachable only in noisy dev mode renders as its raw `%key%` for everyone else
      if (manifest.name && DEV_ONLY_EXTENSION_NAMES.includes(manifest.name)) return [];
      return [
        readJsonFile<LocalizedStringDataContribution>(
          resolve(EXTENSIONS_DIR, entry.name, manifest.localizedStrings),
        ),
      ];
    });
}

/**
 * Reads the localization keys contributed by the bundled extensions a production user actually
 * loads. Extension contributions are a shipping localization source alongside the platform shell's
 * own locale assets, so a key defined only here is still localized in the real app.
 *
 * @param locale Locale tag whose contributed keys to read (e.g. `'en'`).
 * @returns Every key contributed for that locale by a production-loaded bundled extension.
 */
export function getExtensionContributedKeys(locale: string): Set<string> {
  const keys = new Set<string>();
  readProductionExtensionContributions().forEach((contribution) => {
    Object.keys(contribution.localizedStrings?.[locale] ?? {}).forEach((key) => keys.add(key));
  });
  return keys;
}

/**
 * Reads the localized string VALUES (not just keys) contributed by the bundled extensions a
 * production user actually loads, for one locale, merged across every extension.
 *
 * Matches the locale tag case-insensitively: `platform-scripture`'s contribution spells the Chinese
 * blocks `zh-Hans`/`zh-Hant` (capital H) where the shell's own shipped assets and
 * `platform-scripture-editor`'s contribution both spell them lowercase, and a caller checking
 * against the shell's shipped tag should still find this extension's values rather than silently
 * seeing an empty block.
 *
 * @param locale Locale tag whose contributed values to read (e.g. `'es'`).
 * @returns Every key/value pair contributed for that locale by a production-loaded bundled
 *   extension. In the unlikely case two extensions contribute the same key for this locale, the
 *   later extension's value wins, same as a plain object spread.
 */
export function getExtensionContributedStrings(locale: string): LanguageStrings {
  const target = locale.toLowerCase();
  let strings: LanguageStrings = {};
  readProductionExtensionContributions().forEach((contribution) => {
    const localeTag = Object.keys(contribution.localizedStrings ?? {}).find(
      (tag) => tag.toLowerCase() === target,
    );
    if (!localeTag) return;
    strings = { ...strings, ...contribution.localizedStrings?.[localeTag] };
  });
  return strings;
}

/**
 * Reads every locale tag any production-loaded bundled extension contributes a `localizedStrings`
 * block for, exactly as spelled in the contribution file (no case normalization — see
 * {@link getExtensionContributedStrings} for why extension locale tags can disagree in case with the
 * shell's shipped tags). A caller comparing against the shell's shipped tags normalizes itself.
 *
 * @returns Every locale tag any production-loaded extension contributes strings for.
 */
export function getExtensionLocaleTags(): string[] {
  const tags = new Set<string>();
  readProductionExtensionContributions().forEach((contribution) => {
    Object.keys(contribution.localizedStrings ?? {}).forEach((tag) => tags.add(tag));
  });
  return [...tags];
}

/**
 * Reads the `metadata` block every production-loaded bundled extension's `localizedStrings`
 * contribution carries inline alongside its string tables, merged across extensions. Mirrors
 * {@link readShippedLocalizationMetadata} for the shell's own `metadata.json` sidecar — extensions
 * have no separate sidecar file, so their metadata lives in the same contribution file as their
 * string tables.
 *
 * @returns The metadata entry for each key that has one, across every production extension.
 */
export function getExtensionLocalizationMetadata(): Record<
  string,
  { fallbackKey?: string; deprecationInfo?: { date: string; message: string } } | undefined
> {
  let metadata: Record<
    string,
    { fallbackKey?: string; deprecationInfo?: { date: string; message: string } } | undefined
  > = {};
  readProductionExtensionContributions().forEach((contribution) => {
    metadata = { ...metadata, ...contribution.metadata };
  });
  return metadata;
}
