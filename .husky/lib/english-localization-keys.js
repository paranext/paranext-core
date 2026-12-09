// Prints every localization key with an English value, one per line, read from the index rather
// than the working tree. Run by run_localization_check in staged-file-checks.sh.
//
// The sources are the ones src/node/data/shipped-locale-assets.test.ts counts: en.json, the `en`
// block of an extension's localizedStrings.json, and a metadata.json `fallbackKey` redirect onto
// one of those two (the runtime follows only one). Unlike the test, this reads each extension's
// conventional contributions path rather than its manifest's, and counts the dev-only extensions
// too.
//
// A file, not `node -e`: the Volta shim on Windows cuts a multi-line `-e` script at its first line
// break.

const { execFileSync } = require('child_process');

const GIT_OPTIONS = { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 };

// A file missing from the index defines nothing. One that is not valid JSON throws, so the check
// fails rather than reporting every key as missing.
function readStaged(path) {
  let text;
  try {
    text = execFileSync('git', ['show', `:${path}`], {
      ...GIT_OPTIONS,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${path} is not valid JSON: ${error.message}`);
  }
}

const englishKeys = new Set(Object.keys(readStaged('assets/localization/en.json')));
execFileSync(
  'git',
  ['ls-files', '-z', '--', 'extensions/src/*/contributions/localizedStrings.json'],
  GIT_OPTIONS,
)
  .split('\0')
  .filter(Boolean)
  .forEach((path) => {
    Object.keys(readStaged(path).localizedStrings?.en ?? {}).forEach((key) => englishKeys.add(key));
  });

const redirectedKeys = Object.entries(readStaged('assets/localization/metadata.json'))
  .filter(([, entry]) => englishKeys.has(entry?.fallbackKey))
  .map(([key]) => key);

process.stdout.write([...englishKeys, ...redirectedKeys].join('\n'));
