/**
 * Unit test that keeps CI's core e2e spec lists pointing at real specs.
 *
 * The `e2e-core` job in `.github/workflows/test.yml` hands each listed path to Playwright as a
 * filter, and a filter that matches nothing is silently ignored while the other entries still run.
 * So a spec renamed or deleted without updating these lists would drop out of the job with no
 * error, and the job would stay green without it. This test fails on the pull request that makes
 * the list stale.
 */
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  editorPathsPattern,
  ISOLATED_PREFIX,
  parseEditorPathEntries,
  readSpecList,
  readWorkflow,
} from './core-specs';

const REPOSITORY_ROOT = path.join(__dirname, '..');
const EDITOR_LIST = 'core-specs-editor.txt';
const SPEC_LISTS = ['core-specs.txt', EDITOR_LIST];

/** The line in test.yml that builds the pattern {@link editorPathsPattern} mirrors. */
const EDITOR_PATTERN_LINE = `editor_pattern="^($(IFS='|'; echo "\${editor_paths[*]}"))"`;

let trackedFilesCache: string[] | undefined;

/**
 * Every path git tracks, as the pull request's changed-files list would name it. Needs a git
 * checkout, which CI and every development setup have.
 */
function trackedFiles(): string[] {
  trackedFilesCache ??= execFileSync('git', ['-C', REPOSITORY_ROOT, 'ls-files'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\n')
    .filter((line) => line !== '');
  return trackedFilesCache;
}

// Renaming a list and updating only SPEC_LISTS would leave the workflow naming a file that no
// longer exists (or never naming the new one), so the two sets must stay equal.
it('names exactly the SPEC_LISTS files in test.yml', () => {
  const workflow = readWorkflow(REPOSITORY_ROOT);
  const named = new Set(workflow.match(/e2e-tests\/core-specs[A-Za-z0-9_-]*\.txt/g) ?? []);
  expect([...named].sort()).toEqual(SPEC_LISTS.map((list) => `e2e-tests/${list}`).sort());
});

describe('the editor list trigger in test.yml', () => {
  const workflow = readWorkflow(REPOSITORY_ROOT);
  const entries = parseEditorPathEntries(workflow);
  const editorPaths = editorPathsPattern(entries);

  // The checks below test the pattern as built here; this keeps the workflow's build the same.
  it('builds the pattern in test.yml the way these checks do', () => {
    expect(workflow.split('\n').map((line) => line.trim())).toContain(EDITOR_PATTERN_LINE);
  });

  it.each([
    `editor_paths+=("dev-packages\\.json$")`,
    `editor_paths+=('dev-packages\\.json$') # the pin`,
  ])('refuses an entry it cannot read, such as %s', (line) => {
    expect(() => parseEditorPathEntries(`editor_paths+=('src/')\n${line}\n`)).toThrow(
      /on a line of its own/,
    );
  });

  // An entry that matches no file silently stops triggering the editor list — after a rename, for
  // instance — and the job stays green without it, so nothing else would notice. Each entry names
  // one thing, so this checks every one of them.
  it.each(entries)('%s matches a file in the repository', (entry) => {
    const entryPattern = new RegExp(`^(${entry})`);
    // Compared as text, so that a failure prints the fix.
    expect(
      trackedFiles().some((file) => entryPattern.test(file))
        ? 'matches a tracked file'
        : `No tracked file matches the editor_paths entry '${entry}': update editor_paths in ` +
            '.github/workflows/test.yml to the path the editor now uses.',
    ).toBe('matches a tracked file');
  });

  // A pull request that changes one of the editor-list specs, or the list itself, must run that
  // list; the pattern names them by hand, so it has to follow the list.
  it.each([...readSpecList(path.join(__dirname, EDITOR_LIST)), `e2e-tests/${EDITOR_LIST}`])(
    'runs the editor list when %s changes',
    (changedPath) => {
      expect(editorPaths.test(changedPath)).toBe(true);
    },
  );

  // One row per entry, so dropping any one of them fails its own row.
  it.each([
    'extensions/src/platform-scripture-editor/src/platform-scripture-editor.web-view.tsx',
    'dev-packages.json',
    `e2e-tests/${EDITOR_LIST}`,
    'e2e-tests/fixtures/no-unasked-edits.body.ts',
    'e2e-tests/fixtures/project-write-judging.ts',
    'e2e-tests/fixtures/usfm-units.ts',
    'e2e-tests/tests/isolated/scripture-editor/no-unasked-edits-power-standard.spec.ts',
    'e2e-tests/tests/isolated/scripture-editor/no-unasked-edits-simple-paragraph-structure.spec.ts',
    'extensions/src/platform-scripture/src/project-data-provider/platform-scripture-extender-pdpe.model.ts',
    'src/node/polyfills/dom-globals.polyfill.ts',
    'c-sharp/Projects/ParatextProjectDataProvider.cs',
    'c-sharp/Projects/ChapterMarkerCorrection.cs',
    'c-sharp/ParanextDataProvider.csproj',
    'c-sharp/assets/usfm.sty',
    'c-sharp/assets/usfm_sb.sty',
    'lib/platform-bible-react/src/components/advanced/footnote-editor/footnote-editor.component.tsx',
    'lib/platform-bible-react/src/components/advanced/marker-menu.component.tsx',
    'lib/platform-bible-react/src/components/advanced/marker-palette-keys.util.ts',
    'lib/platform-bible-react/src/components/advanced/use-marker-palette-session-writers.hook.ts',
    'lib/platform-bible-react/src/components/basics/editor-keyboard-shortcuts.component.tsx',
    'lib/platform-bible-react/src/components/demo/scripture-editor/usj-nodes.css',
  ])('matches an entry for %s', (changedPath) => {
    expect(editorPaths.test(changedPath)).toBe(true);
  });

  it.each([
    'src/renderer/components/docking/tab.tsx',
    'lib/platform-bible-react/src/components/basics/button.component.tsx',
    'lib/platform-bible-react/src/components/advanced/book-chapter-control.component.tsx',
    'c-sharp/Projects/Other.cs',
    'c-sharp/Checks/UsfmLocation.cs',
    'e2e-tests/tests/isolated/docking/other.spec.ts',
  ])('does not run the editor list when %s changes', (changedPath) => {
    expect(editorPaths.test(changedPath)).toBe(false);
  });
});

describe.each(SPEC_LISTS)('%s', (listName) => {
  const entries = readSpecList(path.join(__dirname, listName));

  it('lists at least one spec', () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  // The workflow reads each line as it is, so an entry with a trailing space or a carriage return
  // would pass a trimming reader here and silently match nothing in CI.
  it('has only entries identical to their trimmed form (no stray whitespace or CR)', () => {
    expect(entries.filter((entry) => entry !== entry.trim())).toEqual([]);
  });

  // e2e-isolated.yml joins the lists with `cat`: a list without its final newline would run its
  // last spec into the first line of the next list, and that spec would silently drop out.
  it('ends with a newline, so `cat` keeps its last entry apart from the next list', () => {
    expect(fs.readFileSync(path.join(__dirname, listName), 'utf8').endsWith('\n')).toBe(true);
  });

  it.each(entries)('%s is an isolated spec file that exists', (entry) => {
    expect(entry.startsWith(ISOLATED_PREFIX)).toBe(true);
    expect(entry.endsWith('.spec.ts')).toBe(true);
    expect(
      fs.statSync(path.join(REPOSITORY_ROOT, entry), { throwIfNoEntry: false })?.isFile(),
    ).toBe(true);
  });
});

it('lists no spec twice across the core lists', () => {
  const all = SPEC_LISTS.flatMap((listName) => readSpecList(path.join(__dirname, listName)));
  expect(new Set(all).size).toBe(all.length);
});

/**
 * The name GitHub gives the `e2e-core` job's check: the job's own name in test.yml, then the name
 * of the job it calls in e2e-isolated.yml. A required status check on `main` refers to the check by
 * this name, so a pull request that changes it must rename that required check in the same step;
 * update this constant only together with it.
 */
const E2E_CORE_CHECK_NAME = 'E2E core / ubuntu-22.04';

/** A job's `name:` value as written in a workflow, without surrounding quotes. */
function unquotedName(match: RegExpExecArray | null, where: string): string {
  if (!match)
    throw new Error(
      `Could not find the job name in ${where}; update this test's pattern to the workflow's layout.`,
    );
  return match[1].trim().replace(/^(['"])(.*)\1$/, '$2');
}

it(`keeps the e2e-core check named "${E2E_CORE_CHECK_NAME}"`, () => {
  // A job's `name:` is the first key under it in both workflows; comment lines may come first.
  const callerName = unquotedName(
    /\n {2}e2e-core:\r?\n(?: {4}#.*\r?\n)* {4}name: (.+)/.exec(readWorkflow(REPOSITORY_ROOT)),
    'the e2e-core job of .github/workflows/test.yml',
  );
  const calledWorkflow = fs.readFileSync(
    path.join(REPOSITORY_ROOT, '.github', 'workflows', 'e2e-isolated.yml'),
    'utf8',
  );
  const calledName = unquotedName(
    /\njobs:\r?\n {2}run:\r?\n(?: {4}#.*\r?\n)* {4}name: (.+)/.exec(calledWorkflow),
    'the run job of .github/workflows/e2e-isolated.yml',
  );
  // Compared as text, so that a failure prints the fix.
  expect(
    `${callerName} / ${calledName}` === E2E_CORE_CHECK_NAME
      ? 'unchanged'
      : `The e2e-core check is now named "${callerName} / ${calledName}", not "${E2E_CORE_CHECK_NAME}". ` +
          'Rename it in the required status checks for main in the same step (a repository admin ' +
          'can), then update E2E_CORE_CHECK_NAME in e2e-tests/core-specs.test.ts.',
  ).toBe('unchanged');
});
