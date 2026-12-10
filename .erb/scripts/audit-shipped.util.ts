// Checks the npm packages the installers ship against npm's advisory database. The shipped set is
// the notices lock's npm rows plus Electron, a devDependency that ships as the runtime. `npm audit
// --omit=dev` cannot give that set: it reports packages that never ship and misses Electron.
//
// Given paratext-10-studio's notices (`--studio-notices` and `--studio-lock`), it also checks the
// npm packages those notices list for each extension zip Studio packs from another repository.
//
// Each set is a list of `name@version`, and the extension zips' packages exist here only as such a
// list, with no lockfile for `npm audit` to read. So the rows go straight to the registry's bulk
// advisory endpoint, the endpoint `npm audit` itself queries.
import fs from 'fs';
import path from 'path';
import semver from 'semver';
import { parseArgs } from 'util';
import { npmKey } from './third-party-notices/compare';
import { diffDocument, readLock, sha256 } from './third-party-notices/lock';
import { messageOf, readJsonFile } from './third-party-notices/read-json';
import { readExternalExtensionsSection } from './third-party-notices/read-external-listings';
import { EXTERNAL_EXTENSIONS_HEADING, joinNames } from './third-party-notices/render';
import type { LockPackage, Lockfile, NpmRow } from './third-party-notices/types';

const SEVERITIES = ['info', 'low', 'moderate', 'high', 'critical'];
/**
 * Npm's bulk advisory endpoint on the public registry. It takes `{ name: [versions] }` and answers,
 * keyed by name, with the advisories whose range covers any version sent. npm's registry, proxy and
 * certificate settings do not apply to this request, so a network that needs them fails the query,
 * and the run exits with 2. Node's fetch takes a proxy from `HTTPS_PROXY` only when
 * `NODE_USE_ENV_PROXY=1` is set.
 */
const BULK_ADVISORY_URL = 'https://registry.npmjs.org/-/npm/v1/security/advisories/bulk';
/** Fetch's own timeouts run to minutes, so a stalled request would otherwise hold up the run. */
const QUERY_TIMEOUT_MS = 60_000;
/**
 * A row sent with every query, whose long-published advisory must come back. A shipped set usually
 * has no advisories, so an empty answer cannot on its own show that the query worked. The advisory
 * is found by its id in the URL, so a change in how the URL is written does not fail the run.
 */
const CANARY = { name: 'minimist', version: '1.2.5', advisoryId: 'GHSA-xvch-5gv4-984h' };
/**
 * The options that name Studio's files, as `util.parseArgs` takes them. Each is repeatable, as
 * `util.parseArgs` would otherwise keep the last of a repeated option silently, so that a repeat
 * can be refused.
 */
const STUDIO_OPTIONS = {
  'studio-notices': { type: 'string', multiple: true },
  'studio-lock': { type: 'string', multiple: true },
} as const;
/** The scripture-editors packages, which paranext-core links. No check here reads their code. */
const EDITOR_PACKAGES = [
  '@eten-tech-foundation/platform-editor',
  '@eten-tech-foundation/scripture-utilities',
];

export type Advisory = { title: string; url: string; severity: string; range: string };

/** One advisory as the bulk endpoint answers it, with the fields this check reads. */
type BulkAdvisory = { url: string; title: string; severity: string; vulnerable_versions: string };

/** Posts a `{ name: [versions] }` payload to the bulk endpoint, and returns its parsed answer. */
export type PostBulk = (payload: Record<string, string[]>) => Promise<unknown>;

/** Absolute paths to Studio's notices document and the lock written beside it. */
export interface StudioOptions {
  notices: string;
  lock: string;
}

/** One block of the report: what one check found. */
export interface TargetResult {
  label: string;
  /** Each shipped `name@version` with advisories; absent when the check could not complete. */
  found?: Map<string, Advisory[]>;
  /** Each shipped `name@version` npm cannot audit, so its advisories are unknown. */
  notAudited?: string[];
}

/** Something the report names as left out of the check, and why. */
export interface Omission {
  subject: string;
  reason: string;
}

/** What one query found, and the rows it left out. */
export interface QueryResult {
  /** Each queried `name@version` with advisories, mapped to them. */
  found: Map<string, Advisory[]>;
  /** Each row left out of the query because npm cannot audit its version, and why. */
  notAudited: Omission[];
}

/** Checks rows against npm's advisory database. */
export type QueryAdvisories = (rows: NpmRow[]) => Promise<QueryResult>;

export interface AuditShippedReport {
  targets: TargetResult[];
  /** What the run could not check. Any entry makes the run exit 2. */
  notCovered: Omission[];
  /** Shipped rows whose version npm cannot audit. Listed, but they do not change the exit code. */
  notAudited: Omission[];
  /** Whether Studio's extension zips were part of the run. */
  studio: boolean;
  /** Whether a completed query checked every shipped version of each scripture-editors package. */
  editorsChecked: boolean;
}

/** One target and the rows it ships. */
type TargetRows = { target: TargetResult; rows: NpmRow[] };

const isObject = (value: unknown): value is object => typeof value === 'object' && !!value;
const getSeverityRank = (severity: string) => SEVERITIES.indexOf(severity);
const isBulkAdvisory = (value: unknown): value is BulkAdvisory =>
  isObject(value) &&
  ['url', 'title', 'severity', 'vulnerable_versions'].every(
    (field) => field in value && typeof Reflect.get(value, field) === 'string',
  );

/** The shipped npm rows: the notices lock's npm rows plus Electron. */
export function getShippedRows(
  lockPackages: Pick<LockPackage, 'ecosystem' | 'name' | 'version'>[],
  packageLock: Lockfile,
): NpmRow[] {
  const npmRows = lockPackages
    .filter((p) => p.ecosystem === 'npm')
    .map(({ name, version }) => ({ name, version }));
  if (!npmRows.length) throw new Error('the notices lock has no npm rows');
  const electron = packageLock.packages?.['node_modules/electron']?.version;
  if (!electron) throw new Error('package-lock.json has no node_modules/electron version');
  return [...npmRows, { name: 'electron', version: electron }];
}

/**
 * Reads the bulk endpoint's answer: an object keyed by the names asked about, each holding a list
 * of advisories.
 *
 * @throws On any other shape, so that a changed format fails instead of reading as clean.
 */
function readBulkAnswer(answer: unknown, names: Set<string>): Map<string, BulkAdvisory[]> {
  if (!isObject(answer) || Array.isArray(answer))
    throw new Error("npm's advisory endpoint did not answer with an object");
  const byName = new Map<string, BulkAdvisory[]>();
  Object.entries(answer).forEach(([name, entries]: [string, unknown]) => {
    if (!names.has(name))
      throw new Error(`npm's advisory endpoint answered for ${name}, which was not asked about`);
    if (!Array.isArray(entries))
      throw new Error(
        `npm's advisory endpoint answered for ${name} with something other than a list`,
      );
    if (!entries.every(isBulkAdvisory))
      throw new Error(
        `npm's advisory endpoint answered for ${name} with an advisory that lacks a url, title, ` +
          'severity or vulnerable_versions string',
      );
    byName.set(name, entries);
  });
  return byName;
}

/**
 * Checks each row against npm's advisory database in one query, and keeps the advisories whose
 * range covers the row's version. A range semver can't read is kept.
 *
 * Each row's version is sent, and matched, as `semver.valid` writes it, so `v1.2.3` and `1.2.3+abc`
 * both go as `1.2.3`. A row whose version `semver.valid` rejects, such as `=1.2.3` or `latest`, or
 * that is a prerelease, is left out and returned as not audited. The endpoint can answer the first
 * kind with no advisories, and leaves a prerelease outside ordinary advisory ranges, as semver does
 * by default; either would read as clean.
 *
 * @throws When the query fails, when its answer is not one this check can read, or when the canary
 *   row does not come back with its advisory.
 */
export async function queryAdvisories(rows: NpmRow[], post: PostBulk): Promise<QueryResult> {
  const unique = [...new Map(rows.map((row) => [npmKey(row), row])).values()];
  const notAudited: Omission[] = [];
  // Each row the query covers, keyed as shipped, with the version it is sent and matched as.
  const checked: { key: string; name: string; version: string }[] = [];
  unique.forEach((row) => {
    const key = npmKey(row);
    const version = semver.valid(row.version);
    if (version && !semver.prerelease(version)) {
      checked.push({ key, name: row.name, version });
      return;
    }

    const reason = version
      ? "a prerelease version, which npm's advisory endpoint leaves outside ordinary advisory " +
        'ranges'
      : "its version is not semver, which npm's advisory endpoint cannot match";
    notAudited.push({ subject: key, reason });
  });

  // Built in a Map, as a package name such as `constructor` would collide with an object's own
  // properties.
  const versionsByName = new Map<string, Set<string>>();
  [...checked, CANARY].forEach(({ name, version }) => {
    versionsByName.set(name, (versionsByName.get(name) ?? new Set()).add(version));
  });
  const payload = Object.fromEntries(
    [...versionsByName].map(([name, versions]) => [name, [...versions]]),
  );
  const answer = readBulkAnswer(await post(payload), new Set(versionsByName.keys()));

  // An advisory with several ranges arrives as one entry per range, each with the same URL, so
  // every entry is matched before the URLs are deduplicated.
  const advisoriesFor = (row: NpmRow) => {
    const list: Advisory[] = [];
    (answer.get(row.name) ?? []).forEach((entry) => {
      const range = entry.vulnerable_versions;
      if (semver.validRange(range) && !semver.satisfies(row.version, range)) return;

      if (list.some((a) => a.url === entry.url)) return;

      list.push({ title: entry.title, url: entry.url, severity: entry.severity, range });
    });
    return list;
  };
  if (!advisoriesFor(CANARY).some((a) => a.url.includes(CANARY.advisoryId)))
    throw new Error(
      `npm's advisory endpoint did not report ${CANARY.advisoryId} for ${npmKey(CANARY)}, so ` +
        'its answer cannot be trusted. If npm has withdrawn or re-keyed that advisory, pick ' +
        'another long-published advisory and update `CANARY` in ' +
        '.erb/scripts/audit-shipped.util.ts.',
    );

  const found = new Map<string, Advisory[]>();
  checked.forEach((row) => {
    const list = advisoriesFor(row);
    if (list.length) found.set(row.key, list);
  });
  return { found, notAudited };
}

/** Posts the payload to npm's bulk advisory endpoint, and returns its parsed answer. */
export async function postBulkAdvisories(payload: Record<string, string[]>): Promise<unknown> {
  let response;
  try {
    response = await fetch(BULK_ADVISORY_URL, {
      method: 'POST',
      // The endpoint refuses a body sent without this content type.
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(QUERY_TIMEOUT_MS),
    });
  } catch (err) {
    // A network failure is a bare "fetch failed" whose cause holds the reason.
    const cause =
      err instanceof Error && err.cause !== undefined ? `: ${messageOf(err.cause)}` : '';
    throw new Error(
      `could not reach npm's advisory endpoint: ${messageOf(err)}${cause}. Behind a proxy, set ` +
        'HTTPS_PROXY and NODE_USE_ENV_PROXY=1.',
    );
  }
  if (!response.ok) throw new Error(`npm's advisory endpoint answered HTTP ${response.status}`);
  try {
    return await response.json();
  } catch (err) {
    throw new Error(`could not read the answer of npm's advisory endpoint: ${messageOf(err)}`);
  }
}

/**
 * Reads the command-line options: `--studio-notices` and `--studio-lock`, given together, each as
 * `--option <path>` or `--option=<path>` with an absolute path.
 *
 * @returns `undefined` when neither is given.
 * @throws On an unknown, repeated, incomplete or relative option; on a positional argument,
 *   including one after `--`; or on a value that starts with `-` and is not written as
 *   `--option=<value>`.
 */
export function readStudioArgs(argv: string[]): StudioOptions | undefined {
  const { values } = parseArgs({ args: argv, options: STUDIO_OPTIONS, strict: true });
  const readPath = (name: keyof typeof STUDIO_OPTIONS) => {
    const given = values[name];
    if (!given) return undefined;

    if (given.length > 1) throw new Error(`--${name} is given more than once`);
    const [value] = given;
    if (!value) throw new Error(`--${name} needs a path`);
    if (!path.isAbsolute(value)) throw new Error(`--${name} needs an absolute path, not ${value}`);
    return value;
  };
  const notices = readPath('studio-notices');
  const lock = readPath('studio-lock');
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
 * @throws When npm took an option meant for the script, or as `readStudioArgs` does.
 */
export function readOptions(
  argv: string[],
  env: Record<string, string | undefined>,
): StudioOptions | undefined {
  const taken = Object.keys(STUDIO_OPTIONS).filter(
    (name) => env[`npm_config_${name.replaceAll('-', '_')}`] !== undefined,
  );
  if (taken.length)
    throw new Error(
      `npm kept ${taken.map((name) => `--${name}`).join(' and ')} as its own config instead of ` +
        `passing ${taken.length === 1 ? 'it' : 'them'} to this script. Pass the options after ` +
        '`--`: `npm run audit:shipped -- --studio-notices <path> --studio-lock <path>`.',
    );
  return readStudioArgs(argv);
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
 * Reads the extension listings in Studio's notices, adding a target for each. A document that
 * cannot be read, or has no listings section, is recorded as not covered.
 */
function readZipTargets(studio: StudioOptions, report: AuditShippedReport): TargetRows[] {
  const zipsSubject = "the extension zips Studio's notices describe";
  let section;
  try {
    section = readStudioSection(studio);
  } catch (err) {
    report.notCovered.push({ subject: zipsSubject, reason: messageOf(err) });
    return [];
  }

  if (!section) {
    report.notCovered.push({
      subject: zipsSubject,
      reason: `the document has no "${EXTERNAL_EXTENSIONS_HEADING.slice('## '.length)}" section`,
    });
    return [];
  }

  const targets = section.listings.map((listing) => {
    const target: TargetResult = {
      label: `${listing.checkoutName} (${joinNames(listing.extensions)})`,
    };
    report.targets.push(target);
    if (!listing.packages.length)
      report.notCovered.push({ subject: target.label, reason: 'its listing names no package' });
    return { target, rows: listing.packages };
  });
  section.notItemized.forEach((zip) =>
    report.notCovered.push({
      subject: zip,
      reason: "Studio's notices mark its bundled dependencies not itemized",
    }),
  );
  return targets.filter(({ rows }) => rows.length);
}

/**
 * Checks what core ships and, given Studio's notices, what each extension listing in them includes.
 * Every target's rows go through one query, and each target reports the advisories on its own
 * rows.
 *
 * Without Studio's notices, a failure to check core throws, as the check has nothing else to
 * report. With them, each failure is recorded as not covered, and the rest still runs.
 *
 * @param repo The paranext-core checkout whose lockfile and notices lock describe what core ships.
 */
export async function auditShipped(
  repo: string,
  studio: StudioOptions | undefined,
  query: QueryAdvisories,
): Promise<AuditShippedReport> {
  const report: AuditShippedReport = {
    targets: [],
    notCovered: [],
    notAudited: [],
    studio: !!studio,
    editorsChecked: false,
  };
  const queued: TargetRows[] = [];

  const core: TargetResult = { label: 'paranext-core' };
  report.targets.push(core);
  try {
    const packageLock = readJsonFile<Lockfile>(
      path.join(repo, 'package-lock.json'),
      'the lockfile',
    );
    const lockPackages = readLock(path.join(repo, 'THIRD-PARTY-NOTICES.lock.json')).packages;
    queued.push({ target: core, rows: getShippedRows(lockPackages, packageLock) });
  } catch (err) {
    if (!studio) throw err;
    report.notCovered.push({ subject: core.label, reason: messageOf(err) });
  }
  if (studio) queued.push(...readZipTargets(studio, report));
  if (!queued.length) return report;

  const allRows = queued.flatMap(({ rows }) => rows);
  let result;
  try {
    result = await query(allRows);
  } catch (err) {
    if (!studio) throw err;
    queued.forEach(({ target }) =>
      report.notCovered.push({ subject: target.label, reason: messageOf(err) }),
    );
    return report;
  }

  const { found, notAudited } = result;
  const notAuditedKeys = new Set(notAudited.map(({ subject }) => subject));
  queued.forEach(({ target, rows }) => {
    target.found = new Map(
      rows.flatMap((row) => {
        const advisories = found.get(npmKey(row));
        return advisories ? [[npmKey(row), advisories] as const] : [];
      }),
    );
    const notAuditedForTarget = [...new Set(rows.map(npmKey))].filter((key) =>
      notAuditedKeys.has(key),
    );
    if (notAuditedForTarget.length) target.notAudited = notAuditedForTarget;
  });
  report.notAudited.push(...notAudited);
  // Core's rows hold the versions core ships, so the claim needs them among what was checked.
  report.editorsChecked =
    queued.some(({ target }) => target === core) &&
    EDITOR_PACKAGES.every((name) => {
      const editorRows = allRows.filter((row) => row.name === name);
      return !!editorRows.length && editorRows.every((row) => !notAuditedKeys.has(npmKey(row)));
    });
  return report;
}

/**
 * 2 when anything was not covered, so a zip no check read never passes as clean; otherwise 1 when a
 * check found advisories, and 0 when none did. Rows whose version npm cannot audit, such as
 * prereleases, are reported but do not count.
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
      out.push('Not checked: see "Not covered" below.');
      return;
    }

    target.found.forEach((advisories, key) => {
      const bySeverity = advisories.toSorted(
        (a, b) => getSeverityRank(b.severity) - getSeverityRank(a.severity),
      );
      out.push(`${key}: ${bySeverity.length} advisories, highest ${bySeverity[0].severity}`);
      bySeverity.forEach((a) => out.push(`  ${a.severity}  ${a.title}  ${a.url}`));
    });
    if (target.notAudited)
      out.push(`Not audited: ${target.notAudited.join(', ')}. See "Not audited" below.`);
    else if (!target.found.size) out.push('No shipped npm package version has a known advisory.');
  });
  if (report.notCovered.length) {
    out.push('', 'Not covered:');
    report.notCovered.forEach(({ subject, reason }) => out.push(`  ${subject}: ${reason}`));
  }
  if (report.notAudited.length) {
    out.push(
      '',
      'Not audited, as npm cannot audit these versions; they do not change the exit code:',
    );
    report.notAudited.forEach(({ subject, reason }) => out.push(`  ${subject}: ${reason}`));
  }
  const notCovered = report.notCovered.length ? 'Also not covered' : 'Not covered';
  const editors =
    'the code the scripture-editors packages (@eten-tech-foundation/platform-editor and ' +
    `scripture-utilities) bundle${report.editorsChecked ? ', though their own versions were checked' : ''}`;
  out.push(
    '',
    'Also run `dotnet list c-sharp/ParanextDataProvider.csproj package --vulnerable ' +
      '--include-transitive`.',
    report.studio
      ? `${notCovered}: ${editors}; and any package an extension zip bundles that Studio's ` +
          'notices do not list, such as one added since they were last regenerated.'
      : `${notCovered}: ${editors}; and the extension zips paratext-10-studio adds (the Checking ` +
          "Assistant, Marketplace and Send/Receive). To check those zips as Studio's notices list " +
          'them, pass `-- --studio-notices <path> --studio-lock <path>` with absolute paths to ' +
          "Studio's THIRD-PARTY-NOTICES.md and THIRD-PARTY-NOTICES.lock.json.",
    'Audit the code the scripture-editors packages bundle in the scripture-editors repository.',
  );
  return out;
}
