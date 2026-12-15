// @vitest-environment node
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  auditShipped,
  exitCodeFor,
  formatReport,
  getShippedRows,
  postBulkAdvisories,
  queryAdvisories,
  readOptions,
  readStudioArgs,
} from './audit-shipped.util';
import type { Advisory, QueryAdvisories, TargetResult } from './audit-shipped.util';
import { npmKey } from './third-party-notices/compare';
import { sha256 } from './third-party-notices/lock';
import { pushExternalExtensionsSection } from './third-party-notices/render';
import type {
  ExternalExtension,
  ExternalExtensionListing,
  NpmRow,
} from './third-party-notices/types';

const advisory = (name: string, n = 1, range = '*'): Advisory => ({
  title: `${name} problem ${n}`,
  url: `https://example.test/${name}/${n}`,
  severity: 'high',
  range,
});

/** An advisory as the bulk endpoint answers it. */
const entry = (url: string, range: string) => ({
  id: 1,
  url,
  title: `problem at ${url}`,
  severity: 'high',
  vulnerable_versions: range,
  cwe: [],
});
const canaryUrl = 'https://github.com/advisories/GHSA-xvch-5gv4-984h';
const canary = { minimist: [entry(canaryUrl, '>=1.0.0 <1.2.6')] };
/** Lockfile entries the notices do not list: build tooling, and a nested copy at another version. */
const unlistedLockEntries = {
  'node_modules/webpack': { version: '5.0.0' },
  'node_modules/foo/node_modules/dompurify': { version: '2.0.0' },
};

describe('getShippedRows', () => {
  const packageLock = {
    packages: { 'node_modules/electron': { version: '39.8.8' }, ...unlistedLockEntries },
  };

  it('takes the npm rows and adds Electron, and nothing else from the lockfile', () => {
    const rows = getShippedRows(
      [
        { ecosystem: 'npm', name: 'dompurify', version: '3.4.12' },
        { ecosystem: 'nuget', name: 'MessagePack', version: '2.5.192' },
      ],
      packageLock,
    );
    expect(rows).toEqual([
      { name: 'dompurify', version: '3.4.12' },
      { name: 'electron', version: '39.8.8' },
    ]);
  });

  it('throws when the notices lock has no npm rows', () => {
    expect(() => getShippedRows([], packageLock)).toThrow(/no npm rows/);
  });

  it('throws when the lockfile has no Electron version', () => {
    expect(() =>
      getShippedRows([{ ecosystem: 'npm', name: 'dompurify', version: '3.4.12' }], {
        packages: {},
      }),
    ).toThrow(/electron/);
  });
});

describe('queryAdvisories', () => {
  const answering = (answer: unknown) => vi.fn(async () => answer);
  const urlsOf = (advisories?: Advisory[]) => advisories?.map((a) => a.url);

  it('sends each name once with its versions and the canary, and matches each row by range', async () => {
    const post = answering({
      ...canary,
      'js-yaml': [
        entry('https://example.test/1', '<4.3.0'),
        entry('https://example.test/2', '<4.3.2'),
      ],
    });
    const { found, notAudited } = await queryAdvisories(
      [
        { name: 'js-yaml', version: '4.2.0' },
        { name: '@scope/a', version: '1.0.0' },
        { name: 'js-yaml', version: '4.3.2' },
        { name: 'js-yaml', version: '4.2.0' },
      ],
      post,
    );
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith({
      'js-yaml': ['4.2.0', '4.3.2'],
      '@scope/a': ['1.0.0'],
      minimist: ['1.2.5'],
    });
    expect([...found.keys()]).toEqual(['js-yaml@4.2.0']);
    expect(urlsOf(found.get('js-yaml@4.2.0'))).toEqual([
      'https://example.test/1',
      'https://example.test/2',
    ]);
    expect(notAudited).toEqual([]);
  });

  it('matches each range of an advisory that has several, before taking its URL once', async () => {
    const url = 'https://example.test/semver';
    const post = answering({
      ...canary,
      semver: [
        entry(url, '>=2.0.0-alpha <5.7.2'),
        entry(url, '>=7.0.0 <7.5.2'),
        entry(url, '>=6.0.0 <6.3.1'),
      ],
    });
    const { found } = await queryAdvisories(
      ['5.7.1', '6.3.1', '7.5.1'].map((version) => ({ name: 'semver', version })),
      post,
    );
    expect([...found.keys()]).toEqual(['semver@5.7.1', 'semver@7.5.1']);
    expect(found.get('semver@7.5.1')).toEqual([
      { title: `problem at ${url}`, url, severity: 'high', range: '>=7.0.0 <7.5.2' },
    ]);
  });

  it('keeps an advisory whose range semver cannot read', async () => {
    const post = answering({ ...canary, a: [entry('https://example.test/a', 'not a range')] });
    const { found } = await queryAdvisories([{ name: 'a', version: '1.0.0' }], post);
    expect(found.get('a@1.0.0')).toHaveLength(1);
  });

  it('sends a version with a v prefix or build metadata as semver writes it, and matches that', async () => {
    const post = answering({
      ...canary,
      a: [entry('https://example.test/a', '<1.0.1')],
      c: [entry('https://example.test/c', '<1.0.1')],
    });
    const { found, notAudited } = await queryAdvisories(
      [
        { name: 'a', version: 'v1.0.0' },
        { name: 'c', version: '1.0.0+build.1' },
        { name: 'c', version: 'v1.0.0+build.2' },
      ],
      post,
    );
    expect(post).toHaveBeenCalledWith({ a: ['1.0.0'], c: ['1.0.0'], minimist: ['1.2.5'] });
    expect([...found.keys()]).toEqual(['a@v1.0.0', 'c@1.0.0+build.1', 'c@v1.0.0+build.2']);
    expect(urlsOf(found.get('c@1.0.0+build.1'))).toEqual(['https://example.test/c']);
    expect(notAudited).toEqual([]);
  });

  it('leaves out a prerelease or non-semver version as not audited', async () => {
    const post = answering(canary);
    const { found, notAudited } = await queryAdvisories(
      [
        { name: 'electron', version: '46.0.0-beta.2' },
        { name: 'a', version: '=1.0.0' },
        { name: 'b', version: '^1.0.0' },
        { name: 'c', version: 'latest' },
        { name: 'd', version: '1.0.0' },
      ],
      post,
    );
    expect(post).toHaveBeenCalledWith({ d: ['1.0.0'], minimist: ['1.2.5'] });
    expect(found.size).toBe(0);
    expect(notAudited).toEqual([
      { subject: 'electron@46.0.0-beta.2', reason: expect.stringMatching(/prerelease/) },
      { subject: 'a@=1.0.0', reason: expect.stringMatching(/not semver/) },
      { subject: 'b@^1.0.0', reason: expect.stringMatching(/not semver/) },
      { subject: 'c@latest', reason: expect.stringMatching(/not semver/) },
    ]);
  });

  it('reports the canary only when it is also a shipped row', async () => {
    const shipped = await queryAdvisories(
      [{ name: 'minimist', version: '1.2.5' }],
      answering(canary),
    );
    expect(urlsOf(shipped.found.get('minimist@1.2.5'))).toEqual([canaryUrl]);
    const other = await queryAdvisories(
      [{ name: 'minimist', version: '1.2.8' }],
      answering(canary),
    );
    expect(other.found.size).toBe(0);
  });

  it.each([
    ['no answer for it', {}],
    ['its advisory at a range that misses it', { minimist: [entry(canaryUrl, '>=1.2.6')] }],
    ['another advisory', { minimist: [entry('https://example.test/other', '*')] }],
  ])('throws when the canary comes back with %s', async (_, answer) => {
    await expect(
      queryAdvisories([{ name: 'a', version: '1.0.0' }], answering(answer)),
    ).rejects.toThrow(/did not report .*GHSA-xvch-5gv4-984h for minimist@1\.2\.5/);
  });

  it('says how to replace the canary when it does not come back', async () => {
    await expect(queryAdvisories([{ name: 'a', version: '1.0.0' }], answering({}))).rejects.toThrow(
      'pick another long-published advisory and update `CANARY` in ' +
        '.erb/scripts/audit-shipped.util.ts',
    );
  });

  it("finds the canary's advisory by its id, however its URL is written", async () => {
    const answer = { minimist: [entry(`${canaryUrl}/`, '>=1.0.0 <1.2.6')] };
    await expect(
      queryAdvisories([{ name: 'a', version: '1.0.0' }], answering(answer)),
    ).resolves.toEqual({ found: new Map(), notAudited: [] });
  });

  it('sends a package whose name is also an object property', async () => {
    const post = answering(canary);
    await queryAdvisories([{ name: 'constructor', version: '1.0.0' }], post);
    expect(post).toHaveBeenCalledWith({ constructor: ['1.0.0'], minimist: ['1.2.5'] });
  });

  it.each([
    // The answer is parsed JSON, which can be null.
    // eslint-disable-next-line no-null/no-null
    [null, /not answer with an object/],
    [[], /not answer with an object/],
    ['text', /not answer with an object/],
    [{ ...canary, other: [] }, /answered for other, which was not asked about/],
    [{ minimist: 'x' }, /answered for minimist with something other than a list/],
    [{ ...canary, a: [{ url: 'u', title: 't', severity: 'high' }] }, /lacks a url, title/],
    [{ ...canary, a: [{ ...entry('u', '*'), url: 1 }] }, /lacks a url, title/],
  ])('throws on an answer it cannot read: %j', async (answer, message) => {
    await expect(
      queryAdvisories([{ name: 'a', version: '1.0.0' }], answering(answer)),
    ).rejects.toThrow(message);
  });

  it('lets a failed post throw', async () => {
    const post = vi.fn(async () => {
      throw new Error('offline');
    });
    await expect(queryAdvisories([{ name: 'a', version: '1.0.0' }], post)).rejects.toThrow(
      'offline',
    );
  });
});

describe('postBulkAdvisories', () => {
  afterEach(() => vi.restoreAllMocks());

  it('posts the payload as JSON, with a timeout, and returns the parsed answer', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(canary), { status: 200 }));
    await expect(postBulkAdvisories({ minimist: ['1.2.5'] })).resolves.toEqual(canary);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk');
    expect(init).toMatchObject({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"minimist":["1.2.5"]}',
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('throws on an HTTP error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 503 }));
    await expect(postBulkAdvisories({})).rejects.toThrow(/answered HTTP 503/);
  });

  it('names the cause of a network failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new TypeError('fetch failed', {
        cause: new Error('getaddrinfo ENOTFOUND registry.npmjs.org'),
      }),
    );
    await expect(postBulkAdvisories({})).rejects.toThrow(
      "could not reach npm's advisory endpoint: fetch failed: getaddrinfo ENOTFOUND",
    );
  });

  it('throws on an answer that is not JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html>', { status: 200 }));
    await expect(postBulkAdvisories({})).rejects.toThrow(/could not read the answer/);
  });
});

describe('readStudioArgs', () => {
  const notices = path.resolve('/studio/THIRD-PARTY-NOTICES.md');
  const lock = path.resolve('/studio/THIRD-PARTY-NOTICES.lock.json');

  it('returns undefined without options', () => {
    expect(readStudioArgs([])).toBe(undefined);
  });

  it('reads both options, spaced or with =', () => {
    expect(readStudioArgs(['--studio-notices', notices, `--studio-lock=${lock}`])).toEqual({
      notices,
      lock,
    });
  });

  it.each([
    [['--extension', 'a=b'], /Unknown option '--extension'/],
    [[notices], /Unexpected argument/],
    [['--studio-notices', notices], /together/],
    [['--studio-lock', lock], /together/],
    [['--studio-notices'], /argument missing/],
    [['--studio-notices=', '--studio-lock', lock], /--studio-notices needs a path/],
    [['--studio-notices', '--studio-lock', lock], /'--studio-notices' argument is ambiguous/],
    [['--studio-notices=--studio-lock', '--studio-lock', lock], /absolute path/],
    [['--studio-notices', 'notices.md', '--studio-lock', lock], /absolute/],
    [['--studio-notices', notices, '--studio-notices', notices], /more than once/],
    [['--studio-notices', notices, `--studio-notices=${notices}`], /more than once/],
  ])('throws on %j', (argv, message) => {
    expect(() => readStudioArgs(argv)).toThrow(message);
  });
});

describe('readOptions', () => {
  const notices = path.resolve('/studio/THIRD-PARTY-NOTICES.md');
  const lock = path.resolve('/studio/THIRD-PARTY-NOTICES.lock.json');

  it('reads the options npm passes on after --', () => {
    expect(readOptions(['--studio-notices', notices, '--studio-lock', lock], {})).toEqual({
      notices,
      lock,
    });
  });

  it('refuses options npm took as its own config, which the script never receives', () => {
    expect(() =>
      readOptions([], { npm_config_studio_notices: notices, npm_config_studio_lock: lock }),
    ).toThrow(/npm kept --studio-notices and --studio-lock .* passing them .* after `--`/);
    expect(() => readOptions([], { npm_config_studio_lock: lock })).toThrow(
      /npm kept --studio-lock as its own config instead of passing it/,
    );
  });
});

describe('auditShipped', () => {
  let dir: string;
  let repo: string;
  let notices: string;
  let studioLock: string;

  const coreRows = [
    { name: 'dompurify', version: '3.4.12' },
    { name: 'electron', version: '39.8.8' },
  ];
  const editorRows = [
    { name: '@eten-tech-foundation/platform-editor', version: '0.8.16' },
    { name: '@eten-tech-foundation/scripture-utilities', version: '0.1.6' },
  ];
  const writeCoreNotices = (rows: NpmRow[]) =>
    fs.writeFileSync(
      path.join(repo, 'THIRD-PARTY-NOTICES.lock.json'),
      JSON.stringify({ packages: rows.map((row) => ({ ecosystem: 'npm', ...row })) }),
    );

  /** One zip in Studio's notices: itemized, with its checkout's listing, or not itemized. */
  type StudioZip = { zip: string; listing?: ExternalExtensionListing };
  const rowOf = (key: string): NpmRow => {
    const at = key.lastIndexOf('@');
    return { name: key.slice(0, at), version: key.slice(at + 1) };
  };
  const listingOf = (checkout: string, zip: string, rows: string[]): StudioZip => ({
    zip,
    listing: { checkoutName: checkout, extensions: [zip], packages: rows.map(rowOf) },
  });
  const notItemized = (zip: string): StudioZip => ({ zip });
  /** Studio's notices as the renderer writes them, so the wording has one source. */
  const studioText = (zips: StudioZip[]) => {
    const entries = Object.fromEntries(
      zips.map(({ zip, listing }): [string, ExternalExtension] => [
        zip,
        listing
          ? { itemized: true, sourceCheckout: listing.checkoutName, reason: 'Itemized.' }
          : { itemized: false, reason: 'Elsewhere.' },
      ]),
    );
    const out = ['# Notices', ''];
    pushExternalExtensionsSection(
      out,
      entries,
      zips.flatMap(({ listing }) => (listing ? [listing] : [])),
    );
    out.push('## .NET data provider (NuGet)', '');
    return out.join('\n');
  };
  /** Writes Studio's notices, and a lock that records `recordedText`'s hash, by default theirs. */
  const writeStudioText = (text: string, recordedText = text) => {
    fs.writeFileSync(notices, text);
    fs.writeFileSync(
      studioLock,
      JSON.stringify({ documentSha256: sha256(recordedText), packages: [] }),
    );
  };
  const writeStudio = (zips: StudioZip[], recordedText?: string) =>
    writeStudioText(studioText(zips), recordedText);
  const studio = () => ({ notices, lock: studioLock });
  /** A query that finds the given advisories by `name@version`, and records the rows it gets. */
  const queryFinding = (advisories: Record<string, Advisory[]> = {}) =>
    vi.fn<QueryAdvisories>(async (rows) => ({
      found: new Map(
        rows.flatMap((row) => {
          const list = advisories[npmKey(row)];
          return list ? [[npmKey(row), list] as const] : [];
        }),
      ),
      notAudited: [],
    }));
  const failingQuery = () =>
    vi.fn<QueryAdvisories>(async () => {
      throw new Error("could not reach npm's advisory endpoint: fetch failed");
    });

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-shipped-test-'));
    repo = path.join(dir, 'core');
    fs.mkdirSync(repo);
    fs.writeFileSync(
      path.join(repo, 'package-lock.json'),
      JSON.stringify({
        packages: { 'node_modules/electron': { version: '39.8.8' }, ...unlistedLockEntries },
      }),
    );
    writeCoreNotices([coreRows[0]]);
    notices = path.join(dir, 'THIRD-PARTY-NOTICES.md');
    studioLock = path.join(dir, 'THIRD-PARTY-NOTICES.lock.json');
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('checks only core without Studio options, printing its block bare', async () => {
    const query = queryFinding();
    const report = await auditShipped(repo, undefined, query);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(coreRows);
    expect(report.targets.map((t) => t.label)).toEqual(['paranext-core']);
    expect(exitCodeFor(report)).toBe(0);
    const lines = formatReport(report);
    expect(lines[0]).toBe('No shipped npm package version has a known advisory.');
    expect(lines.at(-2)).toMatch(/^Not covered: the code the scripture-editors packages/);
    expect(lines.at(-2)).not.toContain('their own versions were checked');
    expect(lines.at(-1)).toBe(
      'Audit the code the scripture-editors packages bundle in the scripture-editors repository.',
    );
  });

  it('neither queries nor reports a lockfile package the notices do not list', async () => {
    const query = queryFinding({
      'webpack@5.0.0': [advisory('webpack')],
      'dompurify@2.0.0': [advisory('dompurify')],
    });
    const report = await auditShipped(repo, undefined, query);
    expect(query).toHaveBeenCalledWith(coreRows);
    expect(report.targets[0].found).toEqual(new Map());
    const text = formatReport(report).join('\n');
    expect(text).not.toContain('webpack');
    expect(text).not.toContain('dompurify@2.0.0');
    expect(exitCodeFor(report)).toBe(0);
  });

  it("throws core's failure when there are no Studio options", async () => {
    await expect(auditShipped(repo, undefined, failingQuery())).rejects.toThrow(
      "could not reach npm's advisory endpoint",
    );
  });

  it('checks core and every listing in one query, and gives each target its own rows', async () => {
    writeStudio([
      listingOf('paratext-assistant', 'checking-assistant', [
        '@eten-tech-foundation/platform-editor@0.8.16',
        'lodash@4.17.20',
        'shared@1.0.0',
      ]),
      listingOf('paratext-bible-internal-extensions', 'paratext-bible-marketplace', [
        'js-yaml@3.13.0',
        'shared@1.0.0',
      ]),
    ]);
    const query = queryFinding({
      'dompurify@3.4.12': [advisory('dompurify')],
      'lodash@4.17.20': [advisory('lodash')],
      'js-yaml@3.13.0': [advisory('js-yaml', 1), advisory('js-yaml', 2)],
      'shared@1.0.0': [advisory('shared')],
    });
    const report = await auditShipped(repo, studio(), query);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][0].map(npmKey)).toEqual([
      'dompurify@3.4.12',
      'electron@39.8.8',
      '@eten-tech-foundation/platform-editor@0.8.16',
      'lodash@4.17.20',
      'shared@1.0.0',
      'js-yaml@3.13.0',
      'shared@1.0.0',
    ]);
    expect(report.targets.map((t) => [t.label, [...(t.found?.keys() ?? [])]])).toEqual([
      ['paranext-core', ['dompurify@3.4.12']],
      ['paratext-assistant (checking-assistant)', ['lodash@4.17.20', 'shared@1.0.0']],
      [
        'paratext-bible-internal-extensions (paratext-bible-marketplace)',
        ['js-yaml@3.13.0', 'shared@1.0.0'],
      ],
    ]);
    expect(report.notCovered).toEqual([]);
    expect(exitCodeFor(report)).toBe(1);
    const lines = formatReport(report);
    expect(lines).toContain('js-yaml@3.13.0: 2 advisories, highest high');
    // Only one of the two editor packages was among the rows.
    expect(lines.at(-2)).not.toContain('their own versions were checked');
  });

  it('says the editor packages were checked when the queried rows hold both', async () => {
    writeCoreNotices([coreRows[0], ...editorRows]);
    const report = await auditShipped(repo, undefined, queryFinding());
    expect(report.editorsChecked).toBe(true);
    expect(formatReport(report).at(-2)).toContain(
      'scripture-utilities) bundle, though their own versions were checked;',
    );
  });

  it('does not say the editor packages were checked when one of their versions was left out', async () => {
    const prerelease = '@eten-tech-foundation/scripture-utilities@0.2.0-beta.1';
    writeCoreNotices([
      coreRows[0],
      ...editorRows,
      { name: '@eten-tech-foundation/scripture-utilities', version: '0.2.0-beta.1' },
    ]);
    const report = await auditShipped(repo, undefined, (rows) =>
      queryAdvisories(rows, async () => canary),
    );
    expect(report.editorsChecked).toBe(false);
    expect(report.notCovered).toEqual([]);
    expect(report.notAudited.map((n) => n.subject)).toEqual([prerelease]);
    expect(report.targets[0].notAudited).toEqual([prerelease]);
    const lines = formatReport(report);
    expect(lines).toContain(`  ${prerelease}: ${report.notAudited[0].reason}`);
    expect(lines).not.toContain('Not covered:');
    expect(lines.at(-2)).not.toContain('their own versions were checked');
    // npm cannot audit a prerelease, so it is reported without failing the check.
    expect(exitCodeFor(report)).toBe(0);
  });

  it('reports a version that is not semver as not audited, without failing the check', async () => {
    writeCoreNotices([coreRows[0], { name: 'odd', version: '=1.0.0' }]);
    const report = await auditShipped(repo, undefined, (rows) =>
      queryAdvisories(rows, async () => canary),
    );
    expect(report.notCovered).toEqual([]);
    expect(report.notAudited).toEqual([
      { subject: 'odd@=1.0.0', reason: expect.stringMatching(/not semver/) },
    ]);
    const lines = formatReport(report);
    expect(lines.slice(0, 5)).toEqual([
      'Not audited: odd@=1.0.0. See "Not audited" below.',
      '',
      'Not audited, as npm cannot audit these versions; they do not change the exit code:',
      `  odd@=1.0.0: ${report.notAudited[0].reason}`,
      '',
    ]);
    expect(exitCodeFor(report)).toBe(0);
  });

  it('checks only core when every zip is not itemized, and reports the zips', async () => {
    writeStudio([
      notItemized('checking-assistant'),
      notItemized('paratext-bible-marketplace'),
      notItemized('paratext-bible-send-receive'),
    ]);
    const query = queryFinding();
    const report = await auditShipped(repo, studio(), query);
    expect(query).toHaveBeenCalledWith(coreRows);
    expect(report.notCovered.map((n) => n.subject)).toEqual([
      'checking-assistant',
      'paratext-bible-marketplace',
      'paratext-bible-send-receive',
    ]);
    expect(formatReport(report).at(-2)).toMatch(
      /^Also not covered: the code the scripture-editors packages/,
    );
    expect(exitCodeFor(report)).toBe(2);
  });

  it('marks every target not covered when the query fails, still printing each block', async () => {
    writeStudio([
      listingOf('paratext-assistant', 'checking-assistant', ['a@1.0.0']),
      listingOf('paratext-bible-internal-extensions', 'paratext-bible-marketplace', ['b@1.0.0']),
    ]);
    const report = await auditShipped(repo, studio(), failingQuery());
    const reason = "could not reach npm's advisory endpoint: fetch failed";
    expect(report.notCovered).toEqual([
      { subject: 'paranext-core', reason },
      { subject: 'paratext-assistant (checking-assistant)', reason },
      { subject: 'paratext-bible-internal-extensions (paratext-bible-marketplace)', reason },
    ]);
    const lines = formatReport(report);
    expect(lines.slice(0, 2)).toEqual([
      '== paranext-core ==',
      'Not checked: see "Not covered" below.',
    ]);
    expect(lines.at(-2)).not.toContain('their own versions were checked');
    expect(lines.at(-1)).toBe(
      'Audit the code the scripture-editors packages bundle in the scripture-editors repository.',
    );
    expect(exitCodeFor(report)).toBe(2);
  });

  it('reports a not-itemized zip and a listing with no rows as not covered', async () => {
    writeStudio([
      listingOf('paratext-assistant', 'checking-assistant', []),
      notItemized('paratext-bible-send-receive'),
    ]);
    const query = queryFinding();
    const report = await auditShipped(repo, studio(), query);
    expect(query).toHaveBeenCalledWith(coreRows);
    expect(report.notCovered.map((n) => n.subject)).toEqual([
      'paratext-assistant (checking-assistant)',
      'paratext-bible-send-receive',
    ]);
    expect(exitCodeFor(report)).toBe(2);
  });

  it('names, in its block, a row the query left out, and reports it as not audited', async () => {
    writeStudio([
      listingOf('paratext-assistant', 'checking-assistant', ['lodash@4.17.20', 'pre@2.0.0-beta.1']),
    ]);
    const post = vi.fn(async () => ({
      ...canary,
      lodash: [entry('https://example.test/lodash', '<4.17.21')],
    }));
    const report = await auditShipped(repo, studio(), (rows) => queryAdvisories(rows, post));
    expect(post).toHaveBeenCalledWith({
      dompurify: ['3.4.12'],
      electron: ['39.8.8'],
      lodash: ['4.17.20'],
      minimist: ['1.2.5'],
    });
    expect(report.notCovered).toEqual([]);
    expect(report.notAudited).toEqual([
      { subject: 'pre@2.0.0-beta.1', reason: expect.stringMatching(/prerelease/) },
    ]);
    const lines = formatReport(report);
    expect(lines.slice(0, 10)).toEqual([
      '== paranext-core ==',
      'No shipped npm package version has a known advisory.',
      '',
      '== paratext-assistant (checking-assistant) ==',
      'lodash@4.17.20: 1 advisories, highest high',
      '  high  problem at https://example.test/lodash  https://example.test/lodash',
      'Not audited: pre@2.0.0-beta.1. See "Not audited" below.',
      '',
      'Not audited, as npm cannot audit these versions; they do not change the exit code:',
      `  pre@2.0.0-beta.1: ${report.notAudited[0].reason}`,
    ]);
    // The advisory on lodash decides the exit code; the prerelease does not.
    expect(exitCodeFor(report)).toBe(1);
  });

  it('refuses a document that is not the one its lock was written beside', async () => {
    writeStudio([listingOf('paratext-assistant', 'checking-assistant', ['a@1.0.0'])], 'other');
    const query = queryFinding();
    const report = await auditShipped(repo, studio(), query);
    expect(query).toHaveBeenCalledWith(coreRows);
    expect(report.notCovered).toEqual([
      {
        subject: "the extension zips Studio's notices describe",
        reason: expect.stringMatching(/not the document this lock was written beside/),
      },
    ]);
    expect(exitCodeFor(report)).toBe(2);
  });

  it('names line endings when a CRLF copy is otherwise the document its lock was written beside', async () => {
    const text = studioText([listingOf('paratext-assistant', 'checking-assistant', ['a@1.0.0'])]);
    fs.writeFileSync(notices, text.replace(/\n/g, '\r\n'));
    fs.writeFileSync(studioLock, JSON.stringify({ documentSha256: sha256(text), packages: [] }));
    const report = await auditShipped(repo, studio(), queryFinding());
    expect(report.notCovered).toEqual([
      {
        subject: "the extension zips Studio's notices describe",
        reason: expect.stringMatching(/CRLF line endings/),
      },
    ]);
  });

  it('reports a document without the section as not covered', async () => {
    fs.writeFileSync(notices, '# Notices\n');
    fs.writeFileSync(studioLock, JSON.stringify({ documentSha256: sha256('# Notices\n') }));
    const report = await auditShipped(repo, studio(), queryFinding());
    expect(report.notCovered[0].reason).toMatch(/no "Extensions packed/);
    expect(exitCodeFor(report)).toBe(2);
  });

  const oneListing = [listingOf('paratext-assistant', 'checking-assistant', ['a@1.0.0'])];
  it.each([
    [
      'a listing that passes the hash check but does not read back',
      () => writeStudioText(studioText(oneListing).replace('`a@1.0.0`', 'a@1.0.0')),
      /"a@1\.0\.0" under .* is not a backticked row/,
    ],
    [
      'a missing notices file',
      () => {
        writeStudio(oneListing);
        fs.rmSync(notices);
      },
      /could not read Studio's notices/,
    ],
    [
      'a lock with no documentSha256',
      () => {
        writeStudio(oneListing);
        fs.writeFileSync(studioLock, JSON.stringify({ packages: [] }));
      },
      /the committed lock records no documentSha256/,
    ],
  ])('reports the zips as not covered given %s', async (_, write, reason) => {
    write();
    const query = queryFinding();
    const report = await auditShipped(repo, studio(), query);
    expect(query).toHaveBeenCalledWith(coreRows);
    expect(report.targets.map((t) => t.label)).toEqual(['paranext-core']);
    expect(report.notCovered).toEqual([
      {
        subject: "the extension zips Studio's notices describe",
        reason: expect.stringMatching(reason),
      },
    ]);
    expect(exitCodeFor(report)).toBe(2);
  });

  it("keeps checking the listings when core's files cannot be read, and prints both", async () => {
    fs.rmSync(path.join(repo, 'THIRD-PARTY-NOTICES.lock.json'));
    const listed = [...editorRows.map(npmKey), 'a@1.0.0'];
    writeStudio([listingOf('paratext-assistant', 'checking-assistant', listed)]);
    const query = queryFinding();
    const report = await auditShipped(repo, studio(), query);
    expect(query.mock.calls[0][0].map(npmKey)).toEqual(listed);
    // The listing names both editor packages, but core's own versions of them went unread.
    expect(report.editorsChecked).toBe(false);
    expect(report.targets[1].found?.size).toBe(0);
    expect(report.notCovered).toEqual([
      {
        subject: 'paranext-core',
        reason: expect.stringMatching(/THIRD-PARTY-NOTICES\.lock\.json/),
      },
    ]);
    const lines = formatReport(report);
    expect(lines.slice(0, 2)).toEqual([
      '== paranext-core ==',
      'Not checked: see "Not covered" below.',
    ]);
    expect(lines).toContain('== paratext-assistant (checking-assistant) ==');
    expect(exitCodeFor(report)).toBe(2);
  });
});

describe('exitCodeFor', () => {
  const clean: TargetResult = { label: 'paranext-core', found: new Map() };
  const flagged: TargetResult = { ...clean, found: new Map([['a@1.0.0', [advisory('a')]]]) };
  const notCovered = [{ subject: 'checking-assistant', reason: 'not itemized' }];
  const notAudited = [{ subject: 'a@1.0.0-beta.1', reason: 'a prerelease version' }];

  it.each([
    ['not covered', 2, [clean], notCovered, []],
    ['advisories plus not covered', 2, [flagged], notCovered, []],
    ['advisories only', 1, [clean, flagged], [], []],
    ['advisories plus not audited', 1, [flagged], [], notAudited],
    ['not audited only', 0, [clean], [], notAudited],
    ['clean', 0, [clean, clean], [], []],
  ])('%s exits %i', (_, code, targets, notCoveredList, notAuditedList) => {
    expect(
      exitCodeFor({
        targets,
        notCovered: notCoveredList,
        notAudited: notAuditedList,
        studio: true,
        editorsChecked: false,
      }),
    ).toBe(code);
  });
});
