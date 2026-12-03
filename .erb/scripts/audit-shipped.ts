// Filters `npm audit` down to the npm packages the installers ship. `npm audit --omit=dev` cannot
// answer that: it reports packages that never ship and misses Electron, a devDependency that ships
// as the runtime. The shipped set is the notices lock's npm rows plus Electron.
//
// Given paratext-10-studio's notices (`--studio-notices` and `--studio-lock`), it also audits the
// npm packages those notices list for each extension zip Studio packs from another repository.
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import semver from 'semver';
import { diffDocument, npmKey, readLock, sha256 } from './third-party-notices/lock';
import { messageOf, readJsonFile } from './third-party-notices/read-json';
import { readExternalExtensionsSection } from './third-party-notices/read-external-listings';
import { EXTERNAL_EXTENSIONS_HEADING, joinNames } from './third-party-notices/render';
import type { LockPackage, Lockfile, LockfileEntry, NpmRow } from './third-party-notices/types';

const REPO = path.resolve(__dirname, '..', '..');
const SEVERITIES = ['info', 'low', 'moderate', 'high', 'critical'];
/** The synthetic lockfile's root package, and the prefix of its holder entries' names. */
const SYNTHETIC_NAME = 'audit-shipped-listing';
const HOLDER_PREFIX = `${SYNTHETIC_NAME}-holder-`;
/**
 * What core's audit skips, whatever the options. The extension listings audit these packages by
 * name and version, but no audit here reads the code they bundle.
 */
const EDITORS_CAVEAT =
  'the scripture-editors packages (@eten-tech-foundation/platform-editor and ' +
  'scripture-utilities), which paranext-core links, so its npm audit skips them and the code ' +
  'they bundle';

export type Advisory = { title: string; url: string; severity: string; range: string };
type AuditEntry = { via?: (string | Advisory)[]; nodes?: string[] };

/** Absolute paths to Studio's notices document and the lock written beside it. */
export interface StudioOptions {
  notices: string;
  lock: string;
}

/** One block of the report: what one audit found. */
export interface TargetResult {
  label: string;
  /** Each shipped `name@version` with advisories; absent when the audit could not complete. */
  found?: Map<string, Advisory[]>;
}

/** Something the run could not audit, and why. */
export interface NotCovered {
  subject: string;
  reason: string;
}

export interface AuditShippedReport {
  targets: TargetResult[];
  notCovered: NotCovered[];
  /** Whether Studio's extension zips were part of the run. */
  studio: boolean;
}

/** A lockfile npm accepts that installs exactly some listed rows, and the manifest beside it. */
export interface SyntheticLockfile {
  packageJson: {
    name: string;
    version: string;
    private: true;
    dependencies: Record<string, string>;
  };
  packageLock: Required<Lockfile> & {
    name: string;
    version: string;
    lockfileVersion: 3;
    requires: true;
  };
}

/** Runs npm audit on the lockfile in a folder, and returns its parsed report. */
export type RunAudit = (cwd: string) => unknown;

const isObject = (value: unknown): value is object => typeof value === 'object' && !!value;
const getSeverityRank = (severity: string) => SEVERITIES.indexOf(severity);

/** The shipped npm set as `name@version`: the notices lock's npm rows plus Electron. */
export function getShippedSet(
  lockPackages: Pick<LockPackage, 'ecosystem' | 'name' | 'version'>[],
  packageLock: Lockfile,
): Set<string> {
  const npmRows = lockPackages.filter((p) => p.ecosystem === 'npm');
  if (!npmRows.length) throw new Error('the notices lock has no npm rows');
  const electron = packageLock.packages?.['node_modules/electron']?.version;
  if (!electron) throw new Error('package-lock.json has no node_modules/electron version');
  return new Set([...npmRows.map(npmKey), npmKey({ name: 'electron', version: electron })]);
}

/** Maps each shipped `name@version` with advisories to the advisories whose range covers it. */
export function findShippedAdvisories(
  audit: unknown,
  packageLock: Lockfile,
  shipped: Set<string>,
): Map<string, Advisory[]> {
  // Matching relies on the version 2 report's fields; a new format must fail, not read as clean.
  if (!isObject(audit) || !('auditReportVersion' in audit) || audit.auditReportVersion !== 2)
    throw new Error('npm audit output is not the version 2 report this check reads');
  if (!('vulnerabilities' in audit) || !isObject(audit.vulnerabilities))
    throw new Error('npm audit output has no vulnerabilities object');
  const found = new Map<string, Advisory[]>();
  Object.entries(audit.vulnerabilities).forEach(([name, entry]: [string, AuditEntry]) => {
    // A via of only strings marks a parent flagged because of a child; the child has its own entry.
    const advisories = (entry.via ?? []).filter((v): v is Advisory => typeof v === 'object');
    if (!advisories.length) return;

    (entry.nodes ?? []).forEach((node) => {
      const version = packageLock.packages?.[node]?.version;
      if (!version) return;

      const key = npmKey({ name, version });
      if (!shipped.has(key)) return;

      // One entry covers every copy of a name, and each advisory has its own range, so keep only
      // the advisories that cover this copy's version. A range semver can't read is kept, and a
      // prerelease version is tested against the range like any other: semver would otherwise
      // leave it outside every ordinary range and drop the advisory.
      const applicable = advisories.filter(
        (a) =>
          !semver.validRange(a.range) ||
          semver.satisfies(version, a.range, { includePrerelease: true }),
      );
      if (!applicable.length) return;

      const list = found.get(key) ?? [];
      applicable.forEach((a) => {
        if (!list.some((b) => b.url === a.url)) list.push(a);
      });
      found.set(key, list);
    });
  });
  return found;
}

/**
 * Reads the command-line options: `--studio-notices` and `--studio-lock`, given together, each as
 * `--option <path>` or `--option=<path>` with an absolute path.
 *
 * @returns `undefined` when neither is given.
 * @throws On an unknown, repeated, incomplete or relative option.
 */
export function parseArgs(argv: string[]): StudioOptions | undefined {
  const values = new Map<string, string>();
  let index = 0;
  while (index < argv.length) {
    const arg = argv[index];
    const equals = arg.indexOf('=');
    const name = equals < 0 ? arg : arg.slice(0, equals);
    if (name !== '--studio-notices' && name !== '--studio-lock')
      throw new Error(`unknown option ${arg}`);
    if (values.has(name)) throw new Error(`${name} is given more than once`);
    const value = equals < 0 ? argv[index + 1] : arg.slice(equals + 1);
    if (!value || value.startsWith('--')) throw new Error(`${name} needs a path`);
    if (!path.isAbsolute(value)) throw new Error(`${name} needs an absolute path, not ${value}`);
    values.set(name, value);
    index += equals < 0 ? 2 : 1;
  }
  const notices = values.get('--studio-notices');
  const lock = values.get('--studio-lock');
  if (!notices && !lock) return undefined;
  if (!notices || !lock)
    throw new Error('--studio-notices and --studio-lock must be given together');
  return { notices, lock };
}

/**
 * Reads the options as `main` receives them.
 *
 * `npm run audit:shipped --studio-notices=<path>`, without `--`, makes npm take the option as its
 * own config and hand the script nothing, which would audit core alone and could exit 0. npm leaves
 * the option in the environment as `npm_config_studio_notices`, so its presence is refused.
 *
 * @throws When npm took an option meant for the script, or as `parseArgs` does.
 */
export function readOptions(
  argv: string[],
  env: Record<string, string | undefined>,
): StudioOptions | undefined {
  const taken = ['studio-notices', 'studio-lock'].filter(
    (name) => env[`npm_config_${name.replace('-', '_')}`] !== undefined,
  );
  if (taken.length)
    throw new Error(
      `npm kept ${taken.map((name) => `--${name}`).join(' and ')} as its own config instead of ` +
        `passing ${taken.length === 1 ? 'it' : 'them'} to this script. Pass the options after ` +
        '`--`: `npm run audit:shipped -- --studio-notices <path> --studio-lock <path>`.',
    );
  return parseArgs(argv);
}

/**
 * A lockfile that installs exactly the given rows, for npm audit to read.
 *
 * Npm audit tests each advisory's range against a package's name and version alone, so a lockfile
 * holding only the listed rows reports what the lockfile that built the zip reports for them. The
 * first version of a name goes at `node_modules/<name>`; each further version nests under a holder
 * entry of its own, because one folder holds one version.
 */
export function buildSyntheticLockfile(rows: NpmRow[]): SyntheticLockfile {
  const dependencies: Record<string, string> = {};
  const packages: Record<string, LockfileEntry> = {
    '': { name: SYNTHETIC_NAME, version: '0.0.0', dependencies },
  };
  const copies = new Map<string, number>();
  rows.forEach(({ name, version }) => {
    if (name === SYNTHETIC_NAME || name.startsWith(HOLDER_PREFIX))
      throw new Error(`the listed package ${name} has a name this check reserves`);
    const copy = (copies.get(name) ?? 0) + 1;
    copies.set(name, copy);
    if (copy === 1) {
      dependencies[name] = version;
      packages[`node_modules/${name}`] = { version };
      return;
    }
    const holder = `${HOLDER_PREFIX}${copy}`;
    const holderKey = `node_modules/${holder}`;
    if (!packages[holderKey]) {
      dependencies[holder] = '0.0.0';
      packages[holderKey] = { version: '0.0.0', dependencies: {} };
    }
    packages[holderKey].dependencies = { ...packages[holderKey].dependencies, [name]: version };
    packages[`${holderKey}/node_modules/${name}`] = { version };
  });
  return {
    packageJson: { name: SYNTHETIC_NAME, version: '0.0.0', private: true, dependencies },
    packageLock: {
      name: SYNTHETIC_NAME,
      version: '0.0.0',
      lockfileVersion: 3,
      requires: true,
      packages,
    },
  };
}

/** Runs `npm audit` on the lockfile in `cwd`, refusing output that holds no report. */
export function runNpmAudit(cwd: string): unknown {
  // npm audit exits non-zero whenever it finds anything, so only its output is meaningful.
  // `shell: true` lets `npm` resolve to `npm.cmd` on Windows. The command is one fixed string,
  // because Node deprecates passing an argument list alongside `shell: true` (DEP0190).
  // The `--include` flags override an `omit` set by NODE_ENV=production or an .npmrc. Without them,
  // Electron and the other shipped devDependencies drop out of the report, and it reads as clean.
  const run = spawnSync(
    'npm audit --json --package-lock-only --include=dev --include=optional --include=peer',
    { cwd, shell: true, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  );
  let audit: unknown;
  try {
    audit = JSON.parse(run.stdout);
  } catch {
    throw new Error(`could not parse npm audit output: ${run.error?.message ?? run.stderr}`);
  }
  // When the audit request itself fails, npm reports `{ "error": ... }` instead of results, and
  // puts the readable reason in a top-level `message`.
  if (isObject(audit) && 'error' in audit) {
    const reason =
      'message' in audit && typeof audit.message === 'string'
        ? audit.message
        : JSON.stringify(audit.error);
    throw new Error(`npm audit failed: ${reason}`);
  }
  return audit;
}

/** Audits the given rows, once each, through one synthetic lockfile in a temporary folder. */
function auditRows(rows: NpmRow[], runAudit: RunAudit): Map<string, Advisory[]> {
  const unique = [...new Map(rows.map((row) => [npmKey(row), row])).values()];
  const { packageJson, packageLock } = buildSyntheticLockfile(unique);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-shipped-'));
  try {
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(packageJson, undefined, 2));
    fs.writeFileSync(
      path.join(dir, 'package-lock.json'),
      JSON.stringify(packageLock, undefined, 2),
    );
    return findShippedAdvisories(runAudit(dir), packageLock, new Set(unique.map(npmKey)));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Reads Studio's notices, refusing a document that is not the one its lock was written beside. */
function readStudioSection(studio: StudioOptions) {
  let text;
  try {
    text = fs.readFileSync(studio.notices, 'utf8');
  } catch (err) {
    throw new Error(`could not read Studio's notices at ${studio.notices}: ${messageOf(err)}`);
  }
  const lock = readLock(studio.lock);
  const drift = diffDocument(lock, studio.notices, text);
  if (drift.length) {
    // The lock hashes the document as committed, with LF line endings, so a CRLF checkout of the
    // same document differs only there. Take both files with `git show`, which writes them as is.
    if (text.includes('\r\n') && sha256(text.replace(/\r\n/g, '\n')) === lock.documentSha256)
      throw new Error(
        `${studio.notices} has CRLF line endings, but its lock was written beside the same ` +
          'document with LF endings. Take both files with `git show` instead.',
      );
    throw new Error(drift.join('; '));
  }
  return readExternalExtensionsSection(text);
}

/**
 * Audits what core ships and, given Studio's notices, what each extension listing in them includes.
 * Every listing's rows go through one npm audit, and each listing reports the advisories on its own
 * rows.
 *
 * Without Studio's notices, a failure to audit core throws, as the check has nothing else to
 * report. With them, each failure is recorded as not covered, and the rest still runs.
 *
 * @param repo The paranext-core checkout whose lockfile and notices lock describe what core ships.
 */
export function auditShipped(
  repo: string,
  studio: StudioOptions | undefined,
  runAudit: RunAudit,
): AuditShippedReport {
  const packageLock = readJsonFile<Lockfile>(path.join(repo, 'package-lock.json'), 'the lockfile');
  const report: AuditShippedReport = { targets: [], notCovered: [], studio: !!studio };

  const core: TargetResult = { label: 'paranext-core' };
  report.targets.push(core);
  try {
    const shipped = getShippedSet(
      readLock(path.join(repo, 'THIRD-PARTY-NOTICES.lock.json')).packages,
      packageLock,
    );
    core.found = findShippedAdvisories(runAudit(repo), packageLock, shipped);
  } catch (err) {
    if (!studio) throw err;
    report.notCovered.push({ subject: core.label, reason: messageOf(err) });
  }
  if (!studio) return report;

  const zips = "the extension zips Studio's notices describe";
  let section;
  try {
    section = readStudioSection(studio);
  } catch (err) {
    report.notCovered.push({ subject: zips, reason: messageOf(err) });
    return report;
  }
  if (!section) {
    report.notCovered.push({
      subject: zips,
      reason: `the document has no "${EXTERNAL_EXTENSIONS_HEADING.slice('## '.length)}" section`,
    });
    return report;
  }

  const listings = section.listings.map((listing) => {
    const target: TargetResult = {
      label: `${listing.checkoutName} (${joinNames(listing.extensions)})`,
    };
    report.targets.push(target);
    if (!listing.packages.length)
      report.notCovered.push({ subject: target.label, reason: 'its listing names no package' });
    return { target, keys: new Set(listing.packages.map(npmKey)), rows: listing.packages };
  });
  const audited = listings.filter(({ rows }) => rows.length);
  if (audited.length) {
    try {
      const found = auditRows(
        audited.flatMap(({ rows }) => rows),
        runAudit,
      );
      audited.forEach(({ target, keys }) => {
        target.found = new Map([...found].filter(([key]) => keys.has(key)));
      });
    } catch (err) {
      audited.forEach(({ target }) =>
        report.notCovered.push({ subject: target.label, reason: messageOf(err) }),
      );
    }
  }
  section.notItemized.forEach((zip) =>
    report.notCovered.push({
      subject: zip,
      reason: "Studio's notices mark its bundled dependencies not itemized",
    }),
  );
  return report;
}

/**
 * 2 when anything was not covered, so a zip no audit read never passes as clean; otherwise 1 when
 * an audit found advisories, and 0 when none did.
 */
export function exitCodeFor(report: AuditShippedReport): 0 | 1 | 2 {
  if (report.notCovered.length) return 2;
  return report.targets.some((target) => target.found?.size) ? 1 : 0;
}

/** The report's lines, as the script prints them. */
export function formatReport(report: AuditShippedReport): string[] {
  const out: string[] = [];
  report.targets.forEach((target, index) => {
    // Core alone is one block, printed without a heading.
    if (report.studio) out.push(...(index ? [''] : []), `== ${target.label} ==`);
    if (!target.found) {
      out.push('Not audited: see "Not covered" below.');
      return;
    }
    target.found.forEach((advisories, key) => {
      const bySeverity = advisories.toSorted(
        (a, b) => getSeverityRank(b.severity) - getSeverityRank(a.severity),
      );
      out.push(`${key}: ${bySeverity.length} advisories, highest ${bySeverity[0].severity}`);
      bySeverity.forEach((a) => out.push(`  ${a.severity}  ${a.title}  ${a.url}`));
    });
    if (!target.found.size) out.push('No shipped npm package version has a known advisory.');
  });
  if (report.notCovered.length) {
    out.push('', 'Not covered:');
    report.notCovered.forEach(({ subject, reason }) => out.push(`  ${subject}: ${reason}`));
  }
  const notCovered = report.notCovered.length ? 'Also not covered' : 'Not covered';
  // The first target is core's; any after it with results is a listing whose rows were audited.
  const listingAudited = report.targets.slice(1).some((target) => target.found);
  const listingClause = listingAudited
    ? ", though the extension listings audit those packages' own versions"
    : '';
  out.push(
    '',
    'Also run `dotnet list c-sharp/ParanextDataProvider.csproj package --vulnerable ' +
      '--include-transitive`.',
    report.studio
      ? `${notCovered}: ${EDITORS_CAVEAT}${listingClause}; and any package an extension zip ` +
          "bundles that Studio's notices do not list, such as one added since they were last " +
          'regenerated.'
      : `${notCovered}: ${EDITORS_CAVEAT}; and the extension zips paratext-10-studio adds (the ` +
          "Checking Assistant, Marketplace and Send/Receive). To audit those zips as Studio's " +
          'notices list them, pass `-- --studio-notices <path> --studio-lock <path>` with ' +
          "absolute paths to Studio's THIRD-PARTY-NOTICES.md and THIRD-PARTY-NOTICES.lock.json.",
  );
  return out;
}

function main(): number {
  const report = auditShipped(REPO, readOptions(process.argv.slice(2), process.env), runNpmAudit);
  formatReport(report).forEach((line) => console.log(line));
  return exitCodeFor(report);
}

if (require.main === module) {
  try {
    process.exitCode = main();
  } catch (err) {
    console.error(`The check could not be completed: ${messageOf(err)}`);
    process.exitCode = 2;
  }
}
