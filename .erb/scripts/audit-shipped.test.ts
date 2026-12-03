// @vitest-environment node
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  auditShipped,
  buildSyntheticLockfile,
  exitCodeFor,
  findShippedAdvisories,
  formatReport,
  getShippedSet,
  parseArgs,
  readOptions,
} from './audit-shipped';
import type { TargetResult } from './audit-shipped';
import { sha256 } from './third-party-notices/lock';

const advisory = (name: string, n = 1, range = '*') => ({
  title: `${name} problem ${n}`,
  url: `https://example.test/${name}/${n}`,
  severity: 'high',
  range,
});

const packageLock = {
  packages: {
    'node_modules/dompurify': { version: '3.4.12' },
    'node_modules/foo/node_modules/dompurify': { version: '2.0.0' },
    'node_modules/electron': { version: '39.8.8' },
    'node_modules/electron-updater': { version: '6.0.0' },
  },
};

describe('getShippedSet', () => {
  it('takes the npm rows and adds Electron', () => {
    const set = getShippedSet(
      [
        { ecosystem: 'npm', name: 'dompurify', version: '3.4.12' },
        { ecosystem: 'nuget', name: 'MessagePack', version: '2.5.192' },
      ],
      packageLock,
    );
    expect([...set]).toEqual(['dompurify@3.4.12', 'electron@39.8.8']);
  });

  it('throws when the notices lock has no npm rows', () => {
    expect(() => getShippedSet([], packageLock)).toThrow(/no npm rows/);
  });

  it('throws when the lockfile has no Electron version', () => {
    expect(() =>
      getShippedSet([{ ecosystem: 'npm', name: 'dompurify', version: '3.4.12' }], { packages: {} }),
    ).toThrow(/electron/);
  });
});

describe('findShippedAdvisories', () => {
  it('reports a shipped package with an advisory, and Electron', () => {
    const audit = {
      auditReportVersion: 2,
      vulnerabilities: {
        dompurify: { via: [advisory('dompurify')], nodes: ['node_modules/dompurify'] },
        electron: {
          via: [advisory('electron', 1), advisory('electron', 2), advisory('electron', 1)],
          nodes: ['node_modules/electron'],
        },
      },
    };
    const found = findShippedAdvisories(
      audit,
      packageLock,
      new Set(['dompurify@3.4.12', 'electron@39.8.8']),
    );
    expect([...found.keys()]).toEqual(['dompurify@3.4.12', 'electron@39.8.8']);
    expect(found.get('electron@39.8.8')).toHaveLength(2);
  });

  it('ignores a nested copy at a version that does not ship', () => {
    const audit = {
      auditReportVersion: 2,
      vulnerabilities: {
        dompurify: {
          via: [advisory('dompurify')],
          nodes: ['node_modules/foo/node_modules/dompurify'],
        },
      },
    };
    expect(findShippedAdvisories(audit, packageLock, new Set(['dompurify@3.4.12'])).size).toBe(0);
  });

  it("keeps only the advisories whose range covers the shipped copy's version", () => {
    const audit = {
      auditReportVersion: 2,
      vulnerabilities: {
        dompurify: {
          via: [advisory('dompurify', 1, '<3.0.0'), advisory('dompurify', 2, '>=3.4.0 <=3.4.16')],
          nodes: ['node_modules/dompurify', 'node_modules/foo/node_modules/dompurify'],
        },
      },
    };
    const found = findShippedAdvisories(audit, packageLock, new Set(['dompurify@3.4.12']));
    expect(found.get('dompurify@3.4.12')?.map((a) => a.url)).toEqual([
      'https://example.test/dompurify/2',
    ]);
  });

  it('keeps an advisory whose range semver cannot read', () => {
    const audit = {
      auditReportVersion: 2,
      vulnerabilities: {
        dompurify: {
          via: [advisory('dompurify', 1, 'not a range')],
          nodes: ['node_modules/dompurify'],
        },
      },
    };
    const found = findShippedAdvisories(audit, packageLock, new Set(['dompurify@3.4.12']));
    expect(found.get('dompurify@3.4.12')).toHaveLength(1);
  });

  it('reports an advisory whose range covers a shipped prerelease version', () => {
    const audit = {
      auditReportVersion: 2,
      vulnerabilities: {
        electron: { via: [advisory('electron', 1, '<46.0.1')], nodes: ['node_modules/electron'] },
      },
    };
    const prereleaseLock = { packages: { 'node_modules/electron': { version: '46.0.0-beta.2' } } };
    const found = findShippedAdvisories(audit, prereleaseLock, new Set(['electron@46.0.0-beta.2']));
    expect(found.get('electron@46.0.0-beta.2')).toHaveLength(1);
  });

  it('ignores entries flagged only because of a child', () => {
    const audit = {
      auditReportVersion: 2,
      vulnerabilities: {
        'electron-updater': {
          via: ['builder-util-runtime'],
          nodes: ['node_modules/electron-updater'],
        },
      },
    };
    expect(
      findShippedAdvisories(audit, packageLock, new Set(['electron-updater@6.0.0'])).size,
    ).toBe(0);
  });

  it.each([undefined, {}, { vulnerabilities: {} }, { auditReportVersion: 3, vulnerabilities: {} }])(
    'throws on audit output that is not a version 2 report: %j',
    (audit) => {
      expect(() => findShippedAdvisories(audit, packageLock, new Set())).toThrow(/version 2/);
    },
  );

  it.each([{ auditReportVersion: 2 }, { auditReportVersion: 2, vulnerabilities: 'nope' }])(
    'throws on a version 2 report without a vulnerabilities object: %j',
    (audit) => {
      expect(() => findShippedAdvisories(audit, packageLock, new Set())).toThrow(/vulnerabilities/);
    },
  );
});

describe('parseArgs', () => {
  const notices = path.resolve('/studio/THIRD-PARTY-NOTICES.md');
  const lock = path.resolve('/studio/THIRD-PARTY-NOTICES.lock.json');

  it('returns undefined without options', () => {
    expect(parseArgs([])).toBe(undefined);
  });

  it('reads both options, spaced or with =', () => {
    expect(parseArgs(['--studio-notices', notices, `--studio-lock=${lock}`])).toEqual({
      notices,
      lock,
    });
  });

  it.each([
    [['--extension', 'a=b'], /unknown option/],
    [['--studio-notices', notices], /together/],
    [['--studio-lock', lock], /together/],
    [['--studio-notices'], /needs a path/],
    [['--studio-notices', '--studio-lock', lock], /needs a path/],
    [['--studio-notices', 'notices.md', '--studio-lock', lock], /absolute/],
    [['--studio-notices', notices, '--studio-notices', notices], /more than once/],
  ])('throws on %j', (argv, message) => {
    expect(() => parseArgs(argv)).toThrow(message);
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

describe('buildSyntheticLockfile', () => {
  it('installs each row once, nesting a second version of a name under a holder', () => {
    const { packageJson, packageLock: lock } = buildSyntheticLockfile([
      { name: '@scope/a', version: '1.0.0' },
      { name: 'lucide-react', version: '1.8.0' },
      { name: 'lucide-react', version: '1.47.0' },
      { name: 'other', version: '1.0.0' },
      { name: 'other', version: '2.0.0' },
    ]);
    expect(lock.lockfileVersion).toBe(3);
    expect(lock.packages).toEqual({
      '': {
        name: 'audit-shipped-listing',
        version: '0.0.0',
        dependencies: {
          '@scope/a': '1.0.0',
          'lucide-react': '1.8.0',
          'audit-shipped-listing-holder-2': '0.0.0',
          other: '1.0.0',
        },
      },
      'node_modules/@scope/a': { version: '1.0.0' },
      'node_modules/lucide-react': { version: '1.8.0' },
      'node_modules/audit-shipped-listing-holder-2': {
        version: '0.0.0',
        dependencies: { 'lucide-react': '1.47.0', other: '2.0.0' },
      },
      'node_modules/audit-shipped-listing-holder-2/node_modules/lucide-react': {
        version: '1.47.0',
      },
      'node_modules/other': { version: '1.0.0' },
      'node_modules/audit-shipped-listing-holder-2/node_modules/other': { version: '2.0.0' },
    });
    expect(packageJson.dependencies).toEqual(lock.packages[''].dependencies);
  });

  it('lets findShippedAdvisories report both versions of one name', () => {
    const { packageLock: lock } = buildSyntheticLockfile([
      { name: 'js-yaml', version: '4.1.0' },
      { name: 'js-yaml', version: '3.13.0' },
    ]);
    const audit = {
      auditReportVersion: 2,
      vulnerabilities: {
        'js-yaml': {
          via: [advisory('js-yaml', 1, '<3.13.1'), advisory('js-yaml', 2, '<4.1.1')],
          nodes: [
            'node_modules/js-yaml',
            'node_modules/audit-shipped-listing-holder-2/node_modules/js-yaml',
          ],
        },
      },
    };
    const found = findShippedAdvisories(audit, lock, new Set(['js-yaml@4.1.0', 'js-yaml@3.13.0']));
    expect(found.get('js-yaml@4.1.0')).toHaveLength(1);
    expect(found.get('js-yaml@3.13.0')).toHaveLength(2);
  });

  it('refuses a listed name it reserves for its holders', () => {
    expect(() =>
      buildSyntheticLockfile([{ name: 'audit-shipped-listing-holder-2', version: '1.0.0' }]),
    ).toThrow(/reserves/);
  });
});

describe('auditShipped', () => {
  let dir: string;
  let repo: string;
  let notices: string;
  let studioLock: string;

  // The shape npm writes for a dev package: the link has no version; its target folder's entry
  // does. Parsed from text, as the lockfile is, because `LockfileEntry` types every entry with a
  // version.
  const coreLock = `{
    "packages": {
      "dev-packages/staging/platform-editor": {
        "name": "@eten-tech-foundation/platform-editor",
        "version": "0.8.16"
      },
      "node_modules/@eten-tech-foundation/platform-editor": {
        "resolved": "dev-packages/staging/platform-editor",
        "link": true
      },
      "node_modules/electron": { "version": "39.8.8" }
    }
  }`;

  const listingOf = (checkout: string, zip: string, rows: string[]) =>
    [
      `### ${zip} (built in ${checkout})`,
      '',
      'Its bundled npm packages, listed under "npm production dependencies" below, include ' +
        `${rows.map((row) => `\`${row}\``).join(', ')}.`,
      '',
    ].join('\n');
  const notItemized = (zip: string) =>
    `### ${zip}\n\nIts bundled dependencies are **not itemized** in this document. Elsewhere.\n`;
  const studioText = (blocks: string[]) =>
    [
      '# Notices',
      '',
      '## Extensions packed from other repositories',
      '',
      'Prose.',
      '',
      ...blocks,
      '## .NET data provider (NuGet)',
      '',
    ].join('\n');
  const writeStudio = (blocks: string[], recordedText?: string) => {
    const text = studioText(blocks);
    fs.writeFileSync(notices, text);
    fs.writeFileSync(
      studioLock,
      JSON.stringify({ documentSha256: sha256(recordedText ?? text), packages: [] }),
    );
  };
  const report2 = (vulnerabilities = {}) => ({ auditReportVersion: 2, vulnerabilities });
  const studio = () => ({ notices, lock: studioLock });
  const listingKeys = (cwd: string) =>
    Object.keys(JSON.parse(fs.readFileSync(path.join(cwd, 'package-lock.json'), 'utf8')).packages);

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-shipped-test-'));
    repo = path.join(dir, 'core');
    fs.mkdirSync(repo);
    fs.writeFileSync(path.join(repo, 'package-lock.json'), coreLock);
    fs.writeFileSync(
      path.join(repo, 'THIRD-PARTY-NOTICES.lock.json'),
      JSON.stringify({ packages: [{ ecosystem: 'npm', name: 'dompurify', version: '3.4.12' }] }),
    );
    notices = path.join(dir, 'THIRD-PARTY-NOTICES.md');
    studioLock = path.join(dir, 'THIRD-PARTY-NOTICES.lock.json');
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('audits only core without Studio options, printing its block bare', () => {
    const runAudit = vi.fn(() => report2());
    const report = auditShipped(repo, undefined, runAudit);
    expect(runAudit).toHaveBeenCalledTimes(1);
    expect(report.targets.map((t) => t.label)).toEqual(['paranext-core']);
    expect(exitCodeFor(report)).toBe(0);
    expect(formatReport(report)[0]).toBe('No shipped npm package version has a known advisory.');
  });

  it("throws core's failure without Studio options, so it is reported as before", () => {
    expect(() =>
      auditShipped(repo, undefined, () => {
        throw new Error('npm audit failed: offline');
      }),
    ).toThrow('npm audit failed: offline');
  });

  it('audits every listing in one npm audit, and gives each listing its own rows', () => {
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
    const audited: string[][] = [];
    const runAudit = (cwd: string) => {
      if (cwd === repo) return report2();
      audited.push(listingKeys(cwd));
      return report2({
        lodash: { via: [advisory('lodash', 1, '<4.17.21')], nodes: ['node_modules/lodash'] },
        'js-yaml': { via: [advisory('js-yaml', 1, '<3.13.1')], nodes: ['node_modules/js-yaml'] },
        shared: { via: [advisory('shared')], nodes: ['node_modules/shared'] },
        webpack: { via: [advisory('webpack')], nodes: ['node_modules/webpack'] },
      });
    };
    const report = auditShipped(repo, studio(), runAudit);
    // The editor packages core links are ordinary rows here, audited by name and version.
    expect(audited).toEqual([
      [
        '',
        'node_modules/@eten-tech-foundation/platform-editor',
        'node_modules/lodash',
        'node_modules/shared',
        'node_modules/js-yaml',
      ],
    ]);
    expect(report.targets.map((t) => [t.label, [...(t.found?.keys() ?? [])]])).toEqual([
      ['paranext-core', []],
      ['paratext-assistant (checking-assistant)', ['lodash@4.17.20', 'shared@1.0.0']],
      [
        'paratext-bible-internal-extensions (paratext-bible-marketplace)',
        ['js-yaml@3.13.0', 'shared@1.0.0'],
      ],
    ]);
    expect(report.notCovered).toEqual([]);
    expect(exitCodeFor(report)).toBe(1);
    expect(formatReport(report).at(-1)).toContain(
      "though the extension listings audit those packages' own versions",
    );
  });

  it('claims no listing audited the editor packages when every zip is not itemized', () => {
    writeStudio([
      notItemized('checking-assistant'),
      notItemized('paratext-bible-marketplace'),
      notItemized('paratext-bible-send-receive'),
    ]);
    const report = auditShipped(repo, studio(), () => report2());
    expect(report.notCovered).toHaveLength(3);
    const closing = formatReport(report).at(-1);
    expect(closing).toMatch(/^Also not covered: the scripture-editors packages/);
    expect(closing).not.toContain('extension listings audit');
    expect(exitCodeFor(report)).toBe(2);
  });

  it("marks every listing not covered when their audit fails, still printing core's block", () => {
    writeStudio([
      listingOf('paratext-assistant', 'checking-assistant', ['a@1.0.0']),
      listingOf('paratext-bible-internal-extensions', 'paratext-bible-marketplace', ['b@1.0.0']),
    ]);
    let listingDir = '';
    const report = auditShipped(repo, studio(), (cwd) => {
      if (cwd === repo) return report2();
      listingDir = cwd;
      throw new Error('npm audit failed: offline');
    });
    expect(fs.existsSync(listingDir)).toBe(false);
    expect(report.targets[0].found?.size).toBe(0);
    expect(report.notCovered).toEqual([
      { subject: 'paratext-assistant (checking-assistant)', reason: 'npm audit failed: offline' },
      {
        subject: 'paratext-bible-internal-extensions (paratext-bible-marketplace)',
        reason: 'npm audit failed: offline',
      },
    ]);
    const lines = formatReport(report);
    expect(lines.slice(0, 2)).toEqual([
      '== paranext-core ==',
      'No shipped npm package version has a known advisory.',
    ]);
    expect(lines.at(-1)).not.toContain('extension listings audit');
    expect(exitCodeFor(report)).toBe(2);
  });

  it('reports a not-itemized zip and a listing with no rows as not covered', () => {
    writeStudio([
      listingOf('paratext-assistant', 'checking-assistant', []),
      notItemized('paratext-bible-send-receive'),
    ]);
    const runAudit = vi.fn(() => report2());
    const report = auditShipped(repo, studio(), runAudit);
    expect(runAudit).toHaveBeenCalledTimes(1);
    expect(report.notCovered.map((n) => n.subject)).toEqual([
      'paratext-assistant (checking-assistant)',
      'paratext-bible-send-receive',
    ]);
    expect(exitCodeFor(report)).toBe(2);
  });

  it('refuses a document that is not the one its lock was written beside', () => {
    writeStudio([listingOf('paratext-assistant', 'checking-assistant', ['a@1.0.0'])], 'other');
    const runAudit = vi.fn(() => report2());
    const report = auditShipped(repo, studio(), runAudit);
    expect(runAudit).toHaveBeenCalledTimes(1);
    expect(report.notCovered).toEqual([
      {
        subject: "the extension zips Studio's notices describe",
        reason: expect.stringMatching(/not the document this lock was written beside/),
      },
    ]);
    expect(exitCodeFor(report)).toBe(2);
  });

  it('names line endings when a CRLF copy is otherwise the document its lock was written beside', () => {
    const text = studioText([listingOf('paratext-assistant', 'checking-assistant', ['a@1.0.0'])]);
    fs.writeFileSync(notices, text.replace(/\n/g, '\r\n'));
    fs.writeFileSync(studioLock, JSON.stringify({ documentSha256: sha256(text), packages: [] }));
    const report = auditShipped(repo, studio(), () => report2());
    expect(report.notCovered).toEqual([
      {
        subject: "the extension zips Studio's notices describe",
        reason: expect.stringMatching(/CRLF line endings/),
      },
    ]);
  });

  it('reports a document without the section as not covered', () => {
    fs.writeFileSync(notices, '# Notices\n');
    fs.writeFileSync(studioLock, JSON.stringify({ documentSha256: sha256('# Notices\n') }));
    const report = auditShipped(repo, studio(), () => report2());
    expect(report.notCovered[0].reason).toMatch(/no "Extensions packed/);
    expect(exitCodeFor(report)).toBe(2);
  });

  it("keeps auditing the listings when core's audit fails, and prints both", () => {
    writeStudio([listingOf('paratext-assistant', 'checking-assistant', ['a@1.0.0'])]);
    const report = auditShipped(repo, studio(), (cwd) => {
      if (cwd === repo) throw new Error('npm audit failed: offline');
      return report2();
    });
    expect(report.targets[1].found?.size).toBe(0);
    expect(report.notCovered).toEqual([
      { subject: 'paranext-core', reason: 'npm audit failed: offline' },
    ]);
    const lines = formatReport(report);
    expect(lines).toContain('== paranext-core ==');
    expect(lines).toContain('== paratext-assistant (checking-assistant) ==');
    expect(lines).toContain('  paranext-core: npm audit failed: offline');
    expect(exitCodeFor(report)).toBe(2);
  });
});

describe('exitCodeFor', () => {
  const clean: TargetResult = { label: 'paranext-core', found: new Map() };
  const flagged: TargetResult = { ...clean, found: new Map([['a@1.0.0', [advisory('a')]]]) };
  const notCovered = [{ subject: 'checking-assistant', reason: 'not itemized' }];

  it.each([
    ['not covered', [clean], notCovered, 2],
    ['advisories plus not covered', [flagged], notCovered, 2],
    ['advisories only', [clean, flagged], [], 1],
    ['clean', [clean, clean], [], 0],
  ])('%s exits %i', (_, targets, notCoveredList, code) => {
    expect(exitCodeFor({ targets, notCovered: notCoveredList, studio: true })).toBe(code);
  });
});
