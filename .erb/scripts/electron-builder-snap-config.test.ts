// @vitest-environment node

// This covers the snap packaging setup rather than a sibling module: `electron-builder.json5` at
// the repo root plus the snapcraft template that the `app-builder-lib` patch under `patches/`
// rewrites. It lives here because `vitest.config.ts` only collects tests from `src/**`,
// `tools/pt9-css-converter/src/**` and `.erb/scripts/**`, and build config belongs to the last.

import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import JSON5 from 'json5';
import { parse as parseYaml } from 'yaml';
import {
  GNOME_PLATFORM_BY_BASE,
  GNOME_PLATFORM_TARGET,
  SYSTEM_LIBRARY_LIMITS_BY_BASE,
} from './snap-platform-pairing';

/**
 * The folder `dotnet publish` writes the Linux data provider to, as `linux.extraResources` in
 * `electron-builder.json5` names it. `ParanextDataProvider.csproj` copies the build machine's ICU
 * into it, which the filter on that entry keeps out of the snap. It is not the only way a native
 * file from the build machine can reach the snap -- a native npm module that `electron-rebuild`
 * compiles under `release/app` would land under `app/` -- which is why
 * `assert-generated-snap-metadata` also checks what every native file in the built snap needs from
 * the base's system libraries.
 */
const LINUX_PUBLISH_FOLDER = './c-sharp/bin/Release/net10.0/publish/linux-x64/';

/** A runner label that names one Ubuntu release, as opposed to the moving `ubuntu-latest`. */
const EXPLICIT_UBUNTU_RUNNER = /^ubuntu-\d+\.\d+$/;

/** Workflows that pin the Linux runner the snap is built on, in their job's `strategy.matrix`. */
const LINUX_RUNNER_WORKFLOWS = ['test.yml', 'package-main.yml', 'publish.yml'];

/**
 * The step each of those workflows installs snapcraft and LXD under.
 *
 * The three copies exist because the step runs BEFORE `actions/checkout`, so it cannot be a local
 * composite action — nothing is on disk to `uses:` yet. Duplication is therefore the only option;
 * silent divergence is not, which is what the test below is for.
 */
const SNAP_TOOLS_STEP_NAME = 'Install snap tools on Linux';

const REPO_ROOT = path.join(__dirname, '..', '..');

/**
 * The attributes of a single plug.
 *
 * Deliberately not called `PlugDescriptor`: electron-builder exports that name for the OUTER map of
 * plug-name to attributes, so reusing it here for the inner bag would read backwards to anyone who
 * knows the library.
 */
type PlugAttributes = {
  interface?: string;
  target?: string;
  'default-provider'?: string;
  content?: string;
};

/** A found plug, keyed by the name it is declared under. */
type NamedPlug = { key: string; descriptor: PlugAttributes };

/** A workflow step, as far as the comparison below needs to see one. */
type WorkflowStep = Record<string, unknown>;

/** A plain object, for walking into parsed config and YAML without asserting a shape. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && !!value && !Array.isArray(value);
}

/**
 * A plug map holds one descriptor per plug name. A plug declared as a bare name has no descriptor
 * at all — electron-builder stores an empty value for it, and YAML yields one for `key:` with
 * nothing after it — so entries are treated as optional and absent ones are filtered out below.
 */
function isPlugMap(value: unknown): value is Record<string, PlugAttributes | undefined> {
  return isRecord(value);
}

let cachedConfig: unknown;

/** `electron-builder.json5`, parsed once for every reader below. */
function readConfig(): unknown {
  cachedConfig ??= JSON5.parse(
    readFileSync(path.join(REPO_ROOT, 'electron-builder.json5'), 'utf8'),
  );
  return cachedConfig;
}

/**
 * `snap.base` from `electron-builder.json5`.
 *
 * Validated rather than narrowed: a config restructure should say so, not surface as a bare
 * TypeError from somewhere downstream.
 */
function readSnapBase(): string {
  const config = readConfig();
  const base: unknown = isRecord(config) && isRecord(config.snap) ? config.snap.base : undefined;
  if (typeof base !== 'string')
    throw new Error(
      'electron-builder.json5 has no string `snap.base`. If the config was restructured, this ' +
        'test and the GNOME platform pairing it guards both need revisiting.',
    );
  return base;
}

/**
 * The `filter` of the `linux.extraResources` entry that packs the data provider's publish folder.
 *
 * Validated rather than narrowed, like `readSnapBase`: if the entry is gone or reshaped, the check
 * on it below should say so instead of passing for want of anything to read.
 */
function readLinuxPublishFolderFilter(): string[] {
  const config = readConfig();
  const linux = isRecord(config) ? config.linux : undefined;
  const extraResources: unknown = isRecord(linux) ? linux.extraResources : undefined;
  const entry = (Array.isArray(extraResources) ? extraResources : [])
    .filter(isRecord)
    .find((candidate) => candidate.from === LINUX_PUBLISH_FOLDER);
  if (!entry)
    throw new Error(
      `electron-builder.json5 has no \`linux.extraResources\` entry from ${LINUX_PUBLISH_FOLDER}. ` +
        'If the data provider is packed some other way now, the ICU exclusion this test guards ' +
        'has to move with it.',
    );
  return Array.isArray(entry.filter)
    ? entry.filter.filter((pattern): pattern is string => typeof pattern === 'string')
    : [];
}

/**
 * Every plug that mounts something at `$SNAP/gnome-platform` in the snap electron-builder would
 * actually emit, gathered from both places one can be declared: electron-builder's snapcraft
 * template, and this repo's own `snap.plugs`.
 *
 * Both are collected because a build-time collision is what breaks the snap: two plugs competing
 * for this one mount point make snapd rename one aside, arbitrarily, at install time. They are
 * merged by key last-wins to mirror electron-builder's own merge (`snap.plugs[plugName] =
 * plugOptions`), so a config entry that legitimately overrides the template's plug under the same
 * key stays one plug here, exactly as it would in the build.
 */
function findGnomePlatformPlugs(): NamedPlug[] {
  const template: unknown = parseYaml(readSnapTemplate());
  const templatePlugs = isRecord(template) && isPlugMap(template.plugs) ? template.plugs : {};

  const config = readConfig();
  // `snap.plugs` accepts a bare plug map as well as an array of names and maps.
  const rawConfigPlugs: unknown =
    isRecord(config) && isRecord(config.snap) ? config.snap.plugs : undefined;
  const configPlugEntries = (Array.isArray(rawConfigPlugs) ? rawConfigPlugs : [rawConfigPlugs])
    .filter(isPlugMap)
    .flatMap((plugMap) => Object.entries(plugMap));

  const mergedByKey = new Map(
    [...Object.entries(templatePlugs), ...configPlugEntries].filter(
      (entry): entry is [string, PlugAttributes] => Boolean(entry[1]),
    ),
  );

  return [...mergedByKey]
    .map(([key, descriptor]) => ({ key, descriptor }))
    .filter(({ descriptor }) => descriptor.target === GNOME_PLATFORM_TARGET);
}

/**
 * Electron-builder's snapcraft template, resolved through the module graph rather than an assumed
 * `node_modules` layout — `app-builder-lib` is a transitive dependency of `electron-builder`, so
 * nothing guarantees npm hoists it to the repo root. `templates/` is package-internal, so a bare
 * read failure is ambiguous; surface it as a prompt to re-check the patch instead.
 */
function readSnapTemplate(): string {
  try {
    const packageRoot = path.dirname(require.resolve('app-builder-lib/package.json'));
    return readFileSync(path.join(packageRoot, 'templates', 'snap', 'snapcraft.yaml'), 'utf8');
  } catch (error) {
    throw new Error(
      "Could not read app-builder-lib's templates/snap/snapcraft.yaml. " +
        'The app-builder-lib patch under patches/ rewrites the GNOME platform plug in that ' +
        'template, so if it has moved or changed shape, check that the patch still applies. ' +
        `Cause: ${error}`,
    );
  }
}

/**
 * The `app-builder-lib` patch files, found by glob rather than by name: patch-package stamps the
 * package version into the filename, so the name changes on every `electron-builder` bump.
 */
function readAppBuilderLibPatches(): string[] {
  const patchesDir = path.join(REPO_ROOT, 'patches');
  return readdirSync(patchesDir)
    .filter((name) => /^app-builder-lib\+.*\.patch$/.test(name))
    .map((name) => readFileSync(path.join(patchesDir, name), 'utf8'));
}

/** The jobs of a workflow under `.github/workflows/`, parsed, keeping only well-formed entries. */
function readWorkflowJobs(workflow: string): Record<string, unknown>[] {
  const parsed: unknown = parseYaml(
    readFileSync(path.join(REPO_ROOT, '.github', 'workflows', workflow), 'utf8'),
  );
  return (isRecord(parsed) && isRecord(parsed.jobs) ? Object.values(parsed.jobs) : []).filter(
    isRecord,
  );
}

/**
 * The `ubuntu-*` labels in each snap-building workflow's matrix (an `os` list or `include[].os`),
 * named so a failure says which workflow. The prefix picks the Linux leg out of the other OSes, so
 * a Linux leg on a label without it is not counted.
 */
function readWorkflowLinuxRunners(): { workflow: string; runners: string[] }[] {
  return LINUX_RUNNER_WORKFLOWS.map((workflow) => {
    const runners = readWorkflowJobs(workflow)
      .map((job) => (isRecord(job.strategy) ? job.strategy.matrix : undefined))
      .filter(isRecord)
      .flatMap((matrix): unknown[] => [
        ...(Array.isArray(matrix.os) ? matrix.os : []),
        ...(Array.isArray(matrix.include)
          ? matrix.include.filter(isRecord).map((entry) => entry.os)
          : []),
      ])
      .filter((label): label is string => typeof label === 'string' && label.startsWith('ubuntu-'));
    return { workflow, runners };
  });
}

/**
 * The snap-toolchain step from each snap-building workflow.
 *
 * Parsed rather than text-sliced so that indentation and the YAML comments around the step cannot
 * register as a difference. The shell script is a single scalar, so the comments _inside_ it are
 * compared along with the commands — which is wanted: a comment that still describes the old
 * behavior is its own kind of drift.
 */
function readSnapToolsSteps(): { workflow: string; step: WorkflowStep | undefined }[] {
  return LINUX_RUNNER_WORKFLOWS.map((workflow) => {
    const step = readWorkflowJobs(workflow)
      .flatMap((job) => (Array.isArray(job.steps) ? job.steps : []))
      .filter(isRecord)
      .find((candidate) => candidate.name === SNAP_TOOLS_STEP_NAME);
    return { workflow, step };
  });
}

/** The cap every remote-service step carries, as the header comment of each workflow states. */
const REMOTE_STEP_TIMEOUT_MINUTES = 90;

/** The job-level backstop for whatever the step caps miss. */
const JOB_TIMEOUT_MINUTES = 180;

/**
 * Every `timeout-minutes` value in each snap-building workflow, split into job and step values and
 * de-duplicated, named so a failure says which workflow drifted.
 */
function readWorkflowTimeouts(): { workflow: string; job: unknown[]; steps: unknown[] }[] {
  return LINUX_RUNNER_WORKFLOWS.map((workflow) => {
    // A job that calls a reusable workflow (`uses:`) cannot carry `timeout-minutes`; its timeouts
    // are those of the called workflow's own jobs.
    const jobs = readWorkflowJobs(workflow).filter((job) => !('uses' in job));
    const steps = jobs
      .flatMap((job) => (Array.isArray(job.steps) ? job.steps : []))
      .filter(isRecord)
      .filter((step) => 'timeout-minutes' in step)
      .map((step) => step['timeout-minutes']);
    return {
      workflow,
      job: [...new Set(jobs.map((job) => job['timeout-minutes']))],
      steps: [...new Set(steps)],
    };
  });
}

/** The npm script that checks the built snap's own metadata, as a workflow would invoke it. */
const SNAP_METADATA_CHECK = 'npm run assert:snap-metadata';

/**
 * Whether one workflow's text invokes the snap metadata check.
 *
 * Split out from the reader below so it can be exercised against a workflow that does NOT invoke
 * it. Every real workflow does, so a predicate asserted only against those would pass just as
 * happily if it always returned true.
 */
function workflowInvokesSnapMetadataCheck(contents: string): boolean {
  return contents.includes(SNAP_METADATA_CHECK);
}

/** Whether each snap-building workflow invokes the check, named so a failure says which one. */
function readWorkflowSnapMetadataChecks(): { workflow: string; checks: boolean }[] {
  return LINUX_RUNNER_WORKFLOWS.map((workflow) => {
    const contents = readFileSync(path.join(REPO_ROOT, '.github', 'workflows', workflow), 'utf8');
    return { workflow, checks: workflowInvokesSnapMetadataCheck(contents) };
  });
}

/** The script that installs the built snap and waits for its data provider, as a step runs it. */
const SNAP_START_SCRIPT = './.erb/scripts/start-snap-and-wait-for-data-provider.sh';

/**
 * Workflows that start the snap they built: the pull request checks and the post-merge Package run.
 * `publish.yml` is deliberately absent -- its snap is not distributed, and Package already starts
 * the snaps of the branches a release is cut from.
 */
const SNAP_START_CHECK_WORKFLOWS = ['test.yml', 'package-main.yml'];

/**
 * Whether one step runs the snap start check: a line of its `run:` script that is exactly the
 * script's path. A substring match would also accept a comment or an `echo` that only names it.
 */
function stepRunsSnapStartCheck(step: WorkflowStep): boolean {
  return (
    typeof step.run === 'string' &&
    step.run.split('\n').some((line) => line.trim() === SNAP_START_SCRIPT)
  );
}

/**
 * The `retry` shell function defined in a script, its lines trimmed so indentation does not count,
 * or `undefined` when the script defines none. From its `retry() {` line to the first line that is
 * only `}`.
 */
function extractRetryFunction(script: string): string[] | undefined {
  const lines = script.split('\n').map((line) => line.trim());
  const start = lines.indexOf('retry() {');
  if (start < 0) return undefined;
  const end = lines.indexOf('}', start);
  return end < 0 ? undefined : lines.slice(start, end + 1);
}

/**
 * Whether a step or job is set to carry on past a failure. Anything but an absent or `false`
 * `continue-on-error` counts, since an expression such as `${{ matrix.experimental }}` can make it
 * true at run time.
 */
function continuesOnError(stepOrJob: Record<string, unknown>): boolean {
  const value = stepOrJob['continue-on-error'];
  return value !== undefined && value !== false;
}

/**
 * Whether a job has a step running the snap start check with neither it nor its job set to continue
 * on error. `if:` conditions are not read: the real steps are deliberately conditioned (the Linux
 * leg, a successful packaging step), and telling a legitimate condition from one that never holds
 * is beyond a test that reads YAML.
 */
function jobBlocksOnSnapStartCheck(job: Record<string, unknown>): boolean {
  return (
    !continuesOnError(job) &&
    (Array.isArray(job.steps) ? job.steps : [])
      .filter(isRecord)
      .some((step) => stepRunsSnapStartCheck(step) && !continuesOnError(step))
  );
}

/**
 * Every distinct pinned Ubuntu version label (`ubuntu-NN.NN`) in a workflow's text, wherever it
 * appears: `runs-on`, a matrix, a job name, or an artifact path built from the label. Reading the
 * text rather than the parsed jobs is what catches the last two. `ubuntu-latest` is not a pinned
 * version and does not match.
 */
function findPinnedUbuntuLabels(text: string): string[] {
  return [...new Set(text.match(/\bubuntu-\d+\.\d+\b/g) ?? [])];
}

/** The pinned Ubuntu labels of every workflow under `.github/workflows`, named per file. */
function readAllWorkflowPinnedUbuntuLabels(): { workflow: string; labels: string[] }[] {
  const workflowsDir = path.join(REPO_ROOT, '.github', 'workflows');
  return readdirSync(workflowsDir)
    .filter((name) => /\.ya?ml$/.test(name))
    .sort()
    .map((workflow) => ({
      workflow,
      labels: findPinnedUbuntuLabels(readFileSync(path.join(workflowsDir, workflow), 'utf8')),
    }));
}

/** Whether each workflow that should start its snap has a job that does, named for failures. */
function readWorkflowSnapStartChecks(): { workflow: string; starts: boolean }[] {
  return SNAP_START_CHECK_WORKFLOWS.map((workflow) => ({
    workflow,
    starts: readWorkflowJobs(workflow).some(jobBlocksOnSnapStartCheck),
  }));
}

describe('electron-builder snap configuration', () => {
  it('declares a snap base whose matching GNOME platform snap is known', () => {
    // Bumping `base` without teaching this map the new pairing should fail loudly rather than
    // silently leaving the previous release's platform snap in place.
    expect(Object.keys(GNOME_PLATFORM_BY_BASE)).toContain(readSnapBase());
  });

  it('declares a snap base whose system library versions are known', () => {
    // The built-snap check compares every native file's needs against this row and fails a base
    // without one, so bumping `base` without it would first fail on the Linux packaging leg.
    expect(Object.keys(SYSTEM_LIBRARY_LIMITS_BY_BASE)).toContain(readSnapBase());
  });

  it('keeps a confinement that ships plugs at all', () => {
    // Under `confinement: 'classic'` electron-builder deletes the entire plugs map (`delete
    // snap.plugs`), so the GNOME platform plug would vanish from the snap while every other
    // assertion in this file still passed — they read the config and the template, not the effect
    // of confinement on them. Absent is fine; the template's default is strict.
    const config = readConfig();
    const confinement: unknown =
      isRecord(config) && isRecord(config.snap) ? config.snap.confinement : undefined;
    expect(confinement).not.toBe('classic');
  });

  it("keeps the build machine's ICU out of the snap", () => {
    // The runner may be a newer Ubuntu than `base`, and then the ICU that
    // `ParanextDataProvider.csproj` copies into the publish folder cannot load inside the snap:
    // the build stays green and the data provider exits at startup. Excluding those files is what
    // makes the runner's version free to differ from `base`.
    //
    // electron-builder applies the patterns in order and a later one overrides an earlier one, so
    // the exclusion has to come after any pattern that would include the files again.
    const filter = readLinuxPublishFolderFilter();
    const exclusion = filter.lastIndexOf('!libicu*');

    expect(exclusion).toBeGreaterThanOrEqual(0);
    expect(filter.slice(exclusion + 1).filter((pattern) => !pattern.startsWith('!'))).toEqual([]);
  });

  it('builds the snap on one explicit Ubuntu runner in every snap-building workflow', () => {
    // Three workflows build the same snap. A release built on a different Ubuntu than the one pull
    // requests are tested on would be the first build of its kind, at the worst moment to find
    // out. And `ubuntu-latest` would move all three to the next release with no commit here.
    const runners = readWorkflowLinuxRunners();
    const [reference] = runners[0].runners;

    expect(reference).toMatch(EXPLICIT_UBUNTU_RUNNER);
    expect(runners).toEqual(
      LINUX_RUNNER_WORKFLOWS.map((workflow) => ({ workflow, runners: [reference] })),
    );
  });

  it('pins the same Ubuntu version everywhere a workflow names one', () => {
    // Retiring a runner image means moving every pinned label at once; one left behind keeps a job
    // on an image GitHub is removing. Jobs on `ubuntu-latest` are left to move on their own.
    const [reference] = readWorkflowLinuxRunners()[0].runners;
    const pinned = readAllWorkflowPinnedUbuntuLabels().filter(({ labels }) => labels.length > 0);

    // Guards against a scan that finds nothing, which would make the comparison below vacuous.
    expect(pinned.map(({ workflow }) => workflow)).toEqual(
      expect.arrayContaining(LINUX_RUNNER_WORKFLOWS),
    );
    expect(pinned).toEqual(pinned.map(({ workflow }) => ({ workflow, labels: [reference] })));
  });

  it('finds pinned Ubuntu labels however a workflow writes them, and only those', () => {
    // The reject side of the assertion above: a label left behind must be seen, in every form.
    const workflow = [
      'runs-on: ubuntu-26.04',
      '    os: [windows-latest, ubuntu-22.04]',
      '      diff -r built/dist-ubuntu-24.04 built/dist-macos-15',
      '    runs-on: ubuntu-latest',
    ].join('\n');

    expect(findPinnedUbuntuLabels(workflow)).toEqual([
      'ubuntu-26.04',
      'ubuntu-22.04',
      'ubuntu-24.04',
    ]);
  });

  it('installs the snap toolchain identically in every snap-building workflow', () => {
    // All three legs build the snap through snapcraft and LXD, so all three meet the same snap
    // store outages, the same auto-refresh mid-pack, and the same failures whose evidence is only
    // in snapcraft's log. Hardening one copy and not another is invisible in review -- the diff
    // looks complete -- and leaves the flake live on whichever leg was missed, including the one
    // behind branch protection.
    const steps = readSnapToolsSteps();

    // Checked first and separately: if the step were renamed everywhere, every entry below would
    // be `undefined` and the equality would pass while comparing nothing.
    expect(steps.filter(({ step }) => !step).map(({ workflow }) => workflow)).toEqual([]);

    // Compared against the first workflow rather than pairwise so a failure's diff names the file
    // that drifted.
    const [reference, ...others] = steps;
    expect(others).toEqual(others.map(({ workflow }) => ({ workflow, step: reference.step })));
  });

  it('bounds steps and jobs with the same timeouts in every snap-building workflow', () => {
    // The three workflows run the same remote calls against the same services, so a cap raised or
    // lowered in one file and not the others leaves one leg failing a slow run the rest survive.
    // An empty `steps` list fails here too, so dropping every cap cannot pass as agreement.
    expect(REMOTE_STEP_TIMEOUT_MINUTES).toBeLessThan(JOB_TIMEOUT_MINUTES);
    expect(readWorkflowTimeouts()).toEqual(
      LINUX_RUNNER_WORKFLOWS.map((workflow) => ({
        workflow,
        job: [JOB_TIMEOUT_MINUTES],
        steps: [REMOTE_STEP_TIMEOUT_MINUTES],
      })),
    );
  });

  it('checks the built snap in every workflow that builds one', () => {
    // This file reads the inputs; `assert-generated-snap-metadata` reads the snap those inputs
    // produced. A workflow that builds a snap without invoking it produces an artifact nothing has
    // checked, and the gap is invisible from the workflow that does invoke it -- so the coverage
    // itself is asserted rather than left to whoever adds the next snap-building workflow.
    expect(readWorkflowSnapMetadataChecks()).toEqual(
      LINUX_RUNNER_WORKFLOWS.map((workflow) => ({ workflow, checks: true })),
    );
  });

  it('can tell a workflow that skips the check from one that runs it', () => {
    // The reject side of the assertion above, which every real workflow satisfies. Without this, a
    // detector that always answered "yes" would keep that assertion green while seeing nothing.
    const buildsOnly = ['        run: |', '          npx electron-builder build --linux'].join(
      '\n',
    );
    const buildsAndChecks = [buildsOnly, `          ${SNAP_METADATA_CHECK}`].join('\n');

    expect(workflowInvokesSnapMetadataCheck(buildsOnly)).toBe(false);
    expect(workflowInvokesSnapMetadataCheck(buildsAndChecks)).toBe(true);
  });

  it('starts the built snap in the pull request checks and in Package', () => {
    // The only check that the data provider really comes up inside the snap, with its ICU from the
    // GNOME platform snap. Without it in the pull request checks, a change that breaks that passes
    // its own CI and first fails after merge.
    expect(readWorkflowSnapStartChecks()).toEqual(
      SNAP_START_CHECK_WORKFLOWS.map((workflow) => ({ workflow, starts: true })),
    );
  });

  it("keeps the start script's store retry identical to the snap-tools step's", () => {
    // The script carries its own copy because the snap-tools step runs before checkout and cannot
    // source it. Both guard the same snap store, so a fix to one copy belongs in the other.
    const script = readFileSync(path.join(REPO_ROOT, SNAP_START_SCRIPT), 'utf8');
    const scriptRetry = extractRetryFunction(script);
    expect(scriptRetry).toBeDefined();

    // Per workflow, so a failure names the one that drifted.
    const steps = readSnapToolsSteps();
    expect(
      steps.map(({ workflow, step }) => ({
        workflow,
        retry: extractRetryFunction(typeof step?.run === 'string' ? step.run : ''),
      })),
    ).toEqual(steps.map(({ workflow }) => ({ workflow, retry: scriptRetry })));
  });

  it('counts the start check only where its failure fails the job', () => {
    // The check is meant to block: a step or job set to continue on error would leave the pull
    // request green with the data provider dead in the snap.
    const runs = { run: SNAP_START_SCRIPT };

    expect(jobBlocksOnSnapStartCheck({ steps: [runs] })).toBe(true);
    expect(jobBlocksOnSnapStartCheck({ steps: [{ ...runs, 'continue-on-error': false }] })).toBe(
      true,
    );
    expect(jobBlocksOnSnapStartCheck({ steps: [{ ...runs, 'continue-on-error': true }] })).toBe(
      false,
    );
    expect(
      jobBlocksOnSnapStartCheck({
        // A GitHub Actions expression, as a workflow file holds it, not a misquoted JS template.
        // eslint-disable-next-line no-template-curly-in-string
        steps: [{ ...runs, 'continue-on-error': '${{ matrix.experimental }}' }],
      }),
    ).toBe(false);
    expect(jobBlocksOnSnapStartCheck({ 'continue-on-error': true, steps: [runs] })).toBe(false);
  });

  it('can tell a step that runs the start check from one that only names it', () => {
    // The reject side of the assertion above, which both real workflows satisfy.
    expect(stepRunsSnapStartCheck({ run: SNAP_START_SCRIPT })).toBe(true);
    expect(stepRunsSnapStartCheck({ run: `set -e\n  ${SNAP_START_SCRIPT}\n` })).toBe(true);
    expect(stepRunsSnapStartCheck({ run: `# See ${SNAP_START_SCRIPT}\nnpm run package` })).toBe(
      false,
    );
    expect(stepRunsSnapStartCheck({ uses: 'actions/upload-artifact@v4' })).toBe(false);
  });

  it('mounts exactly one GNOME platform plug, named for snap.base', () => {
    const expected = GNOME_PLATFORM_BY_BASE[readSnapBase()];
    const plugs = findGnomePlatformPlugs();

    // Asserting on the KEY, and on there being exactly one, is what makes this guard meaningful.
    // snapd matches stored connections by plug name across a refresh, so a plug left under an
    // older name revives the stale connection on every existing install — and a second plug under
    // any other name leaves two competing for this mount point, which snapd breaks by renaming one
    // aside arbitrarily. Both failure modes ship an app that may or may not start, and the
    // unexpected key says which: a stale name means the patch stopped renaming the template plug,
    // an extra one means something in `snap.plugs` declared a second plug on this mount point.
    expect(plugs.map((plug) => plug.key)).toEqual([expected]);
    expect(plugs[0].descriptor.interface).toBe('content');
    // A name/provider mismatch means snapd installs the wrong platform snap to satisfy the plug.
    expect(plugs[0].descriptor['default-provider']).toBe(expected);
    // `content` names the slot the plug connects to and defaults to the plug's own name, so a plug
    // can install the right snap and still connect to nothing, mounting an empty directory. The
    // template sets no `content`, so this passes by default today -- asserted so that a `snap.plugs`
    // entry adding one has to agree with `base`.
    expect(plugs[0].descriptor.content ?? expected).toBe(expected);
  });

  it('keeps the rename in a committed patch, not just in an installed node_modules', () => {
    // The assertion above reads the INSTALLED template, which is what electron-builder consumes —
    // but that stays satisfied by a warm `node_modules` even if the patch file were deleted. A
    // fresh `npm ci` in CI is the real check; this catches the same mistake locally. It confirms
    // the patch is present and names the right plug, not that it would still apply.
    const expected = GNOME_PLATFORM_BY_BASE[readSnapBase()];
    const patches = readAppBuilderLibPatches();

    // Zero patches means a fresh `npm ci` would ship the Ubuntu 18.04 plug. A patch that exists
    // but does not mention the expected name usually means it was regenerated with plain
    // `npx patch-package app-builder-lib`, without `--append`, which drops the rename.
    expect(patches.length).toBeGreaterThan(0);
    expect(patches.some((patch) => patch.includes(expected))).toBe(true);
  });
});
