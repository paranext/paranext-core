import path from 'path';
import { describe, it, expect, vi } from 'vitest';
import { runDownload, FileNotFoundError, type OrgDetectionResult } from './download-db';

type Deps = Parameters<typeof runDownload>[1];

function makeDeps(overrides: Partial<Deps> = {}): Deps {
  return {
    fetchRemoteChecksum: vi.fn(async () => 'abc123'),
    downloadFile: vi.fn(async () => {}),
    calculateChecksum: vi.fn(async () => 'abc123'),
    extractXzFile: vi.fn(async (p: string) => p.replace('.xz', '')),
    fileExists: vi.fn(() => false),
    ensureDir: vi.fn(),
    renameFile: vi.fn(),
    removeFile: vi.fn(),
    readTextFile: vi.fn(() => undefined),
    writeTextFile: vi.fn(),
    log: vi.fn(),
    warn: vi.fn(),
    ...overrides,
  };
}

const XZ_PATH = '/tmp/lexical-db/lexical.db.xz';
const STAGED_PATH = `${XZ_PATH}.download`;
const EXTRACTED_PATH = '/tmp/lexical-db/lexical.db';
const MARKER_PATH = '/tmp/lexical-db/lexical.db.source';

/** Every staging file a killed run can leave in the DB directory. */
const LEFTOVER_STAGING_PATHS = [
  STAGED_PATH,
  `${STAGED_PATH}.part`,
  `${XZ_PATH}.part`,
  `${EXTRACTED_PATH}.part`,
  // Built with `path.join`, as the code under test builds them, so they match on Windows too.
  `${path.join('/tmp/lexical-db', 'LICENSE.md')}.part`,
  `${path.join('/tmp/lexical-db', 'SOURCE.md')}.part`,
];

/**
 * Fake file operations over an in-memory map of path to text, so tests can state what is on disk
 * and read back what a run left there. `downloadFile` writes the staged file; `renameFile` moves
 * it.
 */
function makeFileDeps(initial: Record<string, string> = {}): {
  files: Map<string, string>;
  deps: Partial<Deps>;
} {
  const files = new Map(Object.entries(initial));
  return {
    files,
    deps: {
      fileExists: vi.fn((p: string) => files.has(p)),
      readTextFile: vi.fn((p: string) => files.get(p)),
      writeTextFile: vi.fn((p: string, content: string) => {
        files.set(p, content);
      }),
      renameFile: vi.fn((from: string, to: string) => {
        files.set(to, files.get(from) ?? '');
        files.delete(from);
      }),
      removeFile: vi.fn((p: string) => {
        files.delete(p);
      }),
      downloadFile: vi.fn(async (url: string, destination: string) => {
        if (url.endsWith('.xz')) files.set(destination, 'downloaded');
      }),
    },
  };
}

const REVISION = 'bf358021c8dc2a60ecebc846dbeaccf9f89e831e';

const baseOpts = {
  revision: REVISION,
  localDbDir: '/tmp/lexical-db',
  localDbPath: '/tmp/lexical-db/lexical.db.xz',
  dbFilename: 'lexical.db.xz',
  checksumFilename: 'lexical.db.xz.sha256',
  noticeFilenames: ['LICENSE.md', 'SOURCE.md'],
};

const RAW_BASE = `https://raw.githubusercontent.com/paranext/dependencies/${REVISION}/lexical-db`;

/** Every URL `downloadFile` was asked for, in call order. */
function downloadedUrls(deps: Deps): string[] {
  return vi.mocked(deps.downloadFile).mock.calls.map(([url]) => url);
}

/**
 * The DB archive and the notice files that travel with it are both fetched through `downloadFile`,
 * so assertions about one have to say which they mean.
 */
const isDbUrl = (url: string) => url.endsWith('.xz');
const isNoticeUrl = (url: string) => url.endsWith('.md');

describe('runDownload', () => {
  it('strict + happy path: downloads and extracts', async () => {
    const deps = makeDeps();
    await runDownload(
      { ...baseOpts, detection: { org: 'paranext' } satisfies OrgDetectionResult },
      deps,
    );
    expect(downloadedUrls(deps).filter(isDbUrl)).toHaveLength(1);
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
    expect(deps.warn).not.toHaveBeenCalled();
  });

  it('downloads the checksum, DB and notices at the revision, never at a branch', async () => {
    const deps = makeDeps();
    await runDownload(
      { ...baseOpts, detection: { org: 'paranext' } satisfies OrgDetectionResult },
      deps,
    );
    const urls = [
      ...vi.mocked(deps.fetchRemoteChecksum).mock.calls.map(([url]) => url),
      ...downloadedUrls(deps),
    ];
    expect(urls).toHaveLength(4);
    urls.forEach((url) => expect(url).toContain(`/dependencies/${REVISION}/lexical-db/`));
    expect(vi.mocked(deps.log).mock.calls.flat().join('\n')).toContain(REVISION);
  });

  it('strict + 404 on checksum: rethrows FileNotFoundError', async () => {
    const fetchUrl = `https://raw.githubusercontent.com/paranext/dependencies/${REVISION}/lexical-db/lexical.db.xz.sha256`;
    const deps = makeDeps({
      fetchRemoteChecksum: vi.fn(async () => {
        throw new FileNotFoundError(fetchUrl);
      }),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps),
    ).rejects.toBeInstanceOf(FileNotFoundError);
    expect(deps.downloadFile).not.toHaveBeenCalled();
  });

  it('lenient + 404 on checksum: logs and returns cleanly', async () => {
    const fetchUrl = `https://raw.githubusercontent.com/tjcouch-sil/dependencies/${REVISION}/lexical-db/lexical.db.xz.sha256`;
    const log = vi.fn();
    const deps = makeDeps({
      fetchRemoteChecksum: vi.fn(async () => {
        throw new FileNotFoundError(fetchUrl);
      }),
      log,
    });
    await runDownload({ ...baseOpts, detection: { org: 'tjcouch-sil' } }, deps);
    const messages = log.mock.calls.flat().join('\n');
    expect(messages).toContain('Lexical database files not found');
    expect(messages).toContain(fetchUrl);
    expect(messages).toContain('extension will run without lexical data');
  });

  it('lenient + 404 on DB download: logs and returns cleanly', async () => {
    const dbUrl = `https://media.githubusercontent.com/media/tjcouch-sil/dependencies/${REVISION}/lexical-db/lexical.db.xz`;
    const log = vi.fn();
    const deps = makeDeps({
      downloadFile: vi.fn(async () => {
        throw new FileNotFoundError(dbUrl);
      }),
      log,
    });
    await runDownload({ ...baseOpts, detection: { org: 'tjcouch-sil' } }, deps);
    const messages = log.mock.calls.flat().join('\n');
    expect(messages).toContain('Lexical database files not found');
    expect(messages).toContain(dbUrl);
  });

  it('lenient + non-404 network error: rethrows', async () => {
    const deps = makeDeps({
      fetchRemoteChecksum: vi.fn(async () => {
        throw new Error('ECONNREFUSED');
      }),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'tjcouch-sil' } }, deps),
    ).rejects.toThrow('ECONNREFUSED');
  });

  it('strict + non-404 network error: rethrows', async () => {
    const deps = makeDeps({
      fetchRemoteChecksum: vi.fn(async () => {
        throw new Error('ECONNREFUSED');
      }),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps),
    ).rejects.toThrow('ECONNREFUSED');
  });

  it('detection failure: throws with the underlying reason and never starts the download', async () => {
    // We throw (instead of warning + skipping) so an unexpected git/origin problem can't silently
    // turn into a missing lexical DB at runtime. The reason from the detector is surfaced in the
    // error message so the cause is debuggable without digging into download-db.ts.
    const deps = makeDeps();
    await expect(
      runDownload(
        {
          ...baseOpts,
          detection: { org: undefined, reason: 'no .git directory found' },
        },
        deps,
      ),
    ).rejects.toThrow(/no \.git directory found/);
    expect(deps.fetchRemoteChecksum).not.toHaveBeenCalled();
    expect(deps.downloadFile).not.toHaveBeenCalled();
    expect(deps.extractXzFile).not.toHaveBeenCalled();
    expect(deps.warn).not.toHaveBeenCalled();
  });

  it('local file present + matching checksum: skips download, skips extract if the marker matches', async () => {
    const deps = makeDeps({
      fileExists: vi.fn((p: string) => p === XZ_PATH || p === EXTRACTED_PATH),
      readTextFile: vi.fn((p: string) => (p === MARKER_PATH ? 'abc123\n' : undefined)),
      calculateChecksum: vi.fn(async () => 'abc123'),
    });
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(downloadedUrls(deps).filter(isDbUrl)).toHaveLength(0);
    expect(deps.extractXzFile).not.toHaveBeenCalled();
  });

  it('leftover staging files from a killed run are removed even when no download is needed', async () => {
    const { files, deps: fileDeps } = makeFileDeps({
      [XZ_PATH]: 'xz',
      [EXTRACTED_PATH]: 'db',
      [MARKER_PATH]: 'abc123\n',
      ...Object.fromEntries(LEFTOVER_STAGING_PATHS.map((leftover) => [leftover, 'partial'])),
    });
    const deps = makeDeps({ ...fileDeps, calculateChecksum: vi.fn(async () => 'abc123') });
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(downloadedUrls(deps).filter(isDbUrl)).toHaveLength(0);
    LEFTOVER_STAGING_PATHS.forEach((leftover) => expect(files.has(leftover)).toBe(false));
    expect(files.get(XZ_PATH)).toBe('xz');
    expect(files.get(EXTRACTED_PATH)).toBe('db');
  });

  it.each([
    {
      name: 'a fork whose checksum is not found',
      org: 'tjcouch-sil',
      checksumError: new FileNotFoundError(`${RAW_BASE}/lexical.db.xz.sha256`),
    },
    { name: 'a failed checksum fetch', org: 'paranext', checksumError: new Error('ENOTFOUND') },
  ])(
    'leftover staging files are removed even for $name, which ends the run early',
    async ({ org, checksumError }) => {
      const { files, deps: fileDeps } = makeFileDeps(
        Object.fromEntries(LEFTOVER_STAGING_PATHS.map((leftover) => [leftover, 'partial'])),
      );
      const deps = makeDeps({
        ...fileDeps,
        fetchRemoteChecksum: vi.fn(async () => {
          throw checksumError;
        }),
      });
      // Settles either way: the fork's 404 resolves, the failed fetch rejects.
      await runDownload({ ...baseOpts, detection: { org } }, deps).catch(() => {});
      expect(deps.fetchRemoteChecksum).toHaveBeenCalledTimes(1);
      LEFTOVER_STAGING_PATHS.forEach((leftover) => expect(files.has(leftover)).toBe(false));
    },
  );

  it('a leftover that cannot be removed is warned about and the run carries on', async () => {
    const deps = makeDeps({
      removeFile: vi.fn((p: string) => {
        if (p === STAGED_PATH) throw new Error('EBUSY: resource busy or locked');
      }),
    });
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(vi.mocked(deps.warn).mock.calls.flat().join('\n')).toContain('EBUSY');
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
  });

  it('local file present + matching checksum + missing extracted file: extracts', async () => {
    const deps = makeDeps({
      fileExists: vi.fn((p: string) => p === '/tmp/lexical-db/lexical.db.xz'),
      calculateChecksum: vi.fn(async () => 'abc123'),
    });
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(downloadedUrls(deps).filter(isDbUrl)).toHaveLength(0);
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
  });

  it('local file present + checksum mismatch: re-downloads and re-extracts', async () => {
    // Simulate the "stale local file" scenario: file exists locally, but its checksum differs
    // from the remote, so we should re-download and re-extract.
    const deps = makeDeps({
      fileExists: vi.fn((p: string) => p === '/tmp/lexical-db/lexical.db.xz'),
      fetchRemoteChecksum: vi.fn(async () => 'remote-hash'),
      calculateChecksum: vi
        .fn()
        .mockResolvedValueOnce('local-hash-stale') // local file → stale
        .mockResolvedValueOnce('remote-hash'), // re-downloaded file → matches
    });
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(downloadedUrls(deps).filter(isDbUrl)).toHaveLength(1);
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
  });

  it('lenient + happy path (fork with dependencies repo): downloads and extracts', async () => {
    const deps = makeDeps();
    await runDownload(
      { ...baseOpts, detection: { org: 'tjcouch-sil' } satisfies OrgDetectionResult },
      deps,
    );
    expect(downloadedUrls(deps).filter(isDbUrl)).toHaveLength(1);
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
    expect(deps.warn).not.toHaveBeenCalled();
  });

  it('downloaded file with mismatched checksum twice: throws naming the revision and asking to try again', async () => {
    const deps = makeDeps({
      fetchRemoteChecksum: vi.fn(async () => 'remote-hash'),
      calculateChecksum: vi.fn(async () => 'local-hash'),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps),
    ).rejects.toThrow(`published at ${REVISION} after 2 attempts`);
  });

  it('a mismatch is retried with a fresh checksum and then accepted', async () => {
    // A first attempt that fails verification is retried once with a freshly fetched checksum.
    const { files, deps: fileDeps } = makeFileDeps();
    const deps = makeDeps({
      ...fileDeps,
      fetchRemoteChecksum: vi
        .fn()
        .mockResolvedValueOnce('old-hash')
        .mockResolvedValueOnce('new-hash'),
      calculateChecksum: vi
        .fn()
        .mockResolvedValueOnce('new-hash')
        .mockResolvedValueOnce('new-hash'),
    });
    // The first comparison fails, as it would after a corrupted transfer of either file; the
    // re-fetched checksum agrees with the second download.
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(deps.fetchRemoteChecksum).toHaveBeenCalledTimes(2);
    expect(downloadedUrls(deps).filter(isDbUrl)).toHaveLength(2);
    expect(deps.renameFile).toHaveBeenCalledTimes(1);
    expect(deps.renameFile).toHaveBeenCalledWith(STAGED_PATH, XZ_PATH);
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
    expect(files.get(MARKER_PATH)).toBe('new-hash\n');
  });

  it('two mismatches: leaves the existing files alone and removes the staged download', async () => {
    const { files, deps: fileDeps } = makeFileDeps({
      [XZ_PATH]: 'old xz',
      [EXTRACTED_PATH]: 'old db',
      [MARKER_PATH]: 'old-hash\n',
    });
    const deps = makeDeps({
      ...fileDeps,
      fetchRemoteChecksum: vi.fn(async () => 'remote-hash'),
      calculateChecksum: vi.fn(async (p: string) =>
        p === XZ_PATH ? 'old-hash' : 'something-else',
      ),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps),
    ).rejects.toThrow('try again');
    expect(deps.renameFile).not.toHaveBeenCalled();
    expect(deps.removeFile).toHaveBeenCalledWith(STAGED_PATH);
    expect(files.has(STAGED_PATH)).toBe(false);
    expect(files.get(XZ_PATH)).toBe('old xz');
    expect(files.get(EXTRACTED_PATH)).toBe('old db');
    expect(files.get(MARKER_PATH)).toBe('old-hash\n');
    expect(deps.extractXzFile).not.toHaveBeenCalled();
  });

  it('the staged download cannot be checksummed: propagates and removes it, leaving the rest alone', async () => {
    const { files, deps: fileDeps } = makeFileDeps({
      [XZ_PATH]: 'old xz',
      [EXTRACTED_PATH]: 'old db',
      [MARKER_PATH]: 'old-hash\n',
    });
    const deps = makeDeps({
      ...fileDeps,
      fetchRemoteChecksum: vi.fn(async () => 'remote-hash'),
      calculateChecksum: vi.fn(async (p: string) => {
        if (p === STAGED_PATH) throw new Error('EIO reading staged file');
        return 'old-hash';
      }),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps),
    ).rejects.toThrow('EIO reading staged file');
    expect(files.has(STAGED_PATH)).toBe(false);
    expect(files.get(XZ_PATH)).toBe('old xz');
    expect(files.get(EXTRACTED_PATH)).toBe('old db');
    expect(files.get(MARKER_PATH)).toBe('old-hash\n');
    expect(deps.extractXzFile).not.toHaveBeenCalled();
  });

  it('a staged download that cannot be removed does not hide the checksum error', async () => {
    const deps = makeDeps({
      calculateChecksum: vi.fn(async () => {
        throw new Error('EIO reading staged file');
      }),
      removeFile: vi.fn((p: string) => {
        if (p === STAGED_PATH) throw new Error('EPERM: operation not permitted');
      }),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps),
    ).rejects.toThrow('EIO reading staged file');
    expect(vi.mocked(deps.warn).mock.calls.flat().join('\n')).toContain('EPERM');
  });

  it('the verified download cannot be moved into place: removes it and leaves the rest alone', async () => {
    const { files, deps: fileDeps } = makeFileDeps({
      [XZ_PATH]: 'old xz',
      [EXTRACTED_PATH]: 'old db',
      [MARKER_PATH]: 'old-hash\n',
    });
    const deps = makeDeps({
      ...fileDeps,
      fetchRemoteChecksum: vi.fn(async () => 'remote-hash'),
      calculateChecksum: vi.fn(async (p: string) => (p === XZ_PATH ? 'old-hash' : 'remote-hash')),
      renameFile: vi.fn(() => {
        throw new Error('EBUSY: resource busy or locked');
      }),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps),
    ).rejects.toThrow(`Could not replace ${XZ_PATH}: EBUSY`);
    expect(deps.renameFile).toHaveBeenCalledWith(STAGED_PATH, XZ_PATH);
    expect(files.has(STAGED_PATH)).toBe(false);
    expect(files.get(XZ_PATH)).toBe('old xz');
    expect(files.get(EXTRACTED_PATH)).toBe('old db');
    expect(files.get(MARKER_PATH)).toBe('old-hash\n');
    expect(deps.extractXzFile).not.toHaveBeenCalled();
  });

  it('a run that fails verification, then a run that downloads correctly: the second decompresses the new DB', async () => {
    // Both runs share one set of files, as two `npm install`s in one checkout do. A file's checksum
    // is derived from its content, so each run sees exactly what the previous one left on disk.
    const { files, deps: fileDeps } = makeFileDeps({
      [XZ_PATH]: 'old xz',
      [EXTRACTED_PATH]: 'decompressed old xz',
      [MARKER_PATH]: 'old xz-hash\n',
    });
    let servedBody = 'corrupt xz';
    const deps = makeDeps({
      ...fileDeps,
      fetchRemoteChecksum: vi.fn(async () => 'new xz-hash'),
      calculateChecksum: vi.fn(async (p: string) => `${files.get(p)}-hash`),
      downloadFile: vi.fn(async (url: string, destination: string) => {
        if (isDbUrl(url)) files.set(destination, servedBody);
      }),
      extractXzFile: vi.fn(async (p: string) => {
        files.set(EXTRACTED_PATH, `decompressed ${files.get(p)}`);
        return EXTRACTED_PATH;
      }),
    });
    const opts = { ...baseOpts, detection: { org: 'paranext' } };

    await expect(runDownload(opts, deps)).rejects.toThrow('try again');
    expect(files.get(XZ_PATH)).toBe('old xz');
    expect(files.get(EXTRACTED_PATH)).toBe('decompressed old xz');
    expect(files.get(MARKER_PATH)).toBe('old xz-hash\n');
    expect(files.has(STAGED_PATH)).toBe(false);
    expect(deps.extractXzFile).not.toHaveBeenCalled();

    servedBody = 'new xz';
    await runDownload(opts, deps);
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
    expect(deps.extractXzFile).toHaveBeenCalledWith(XZ_PATH);
    expect(files.get(XZ_PATH)).toBe('new xz');
    expect(files.get(EXTRACTED_PATH)).toBe('decompressed new xz');
    expect(files.get(MARKER_PATH)).toBe('new xz-hash\n');
  });

  it('stuck install: matching .xz, lexical.db present, no marker: decompresses and writes the marker', async () => {
    const { files, deps: fileDeps } = makeFileDeps({ [XZ_PATH]: 'xz', [EXTRACTED_PATH]: 'db' });
    const deps = makeDeps(fileDeps);
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(downloadedUrls(deps).filter(isDbUrl)).toHaveLength(0);
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
    expect(files.get(MARKER_PATH)).toBe('abc123\n');
  });

  it('stuck install: a marker with a different checksum decompresses again', async () => {
    const { files, deps: fileDeps } = makeFileDeps({
      [XZ_PATH]: 'xz',
      [EXTRACTED_PATH]: 'db',
      [MARKER_PATH]: 'some-older-hash\n',
    });
    const deps = makeDeps(fileDeps);
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
    expect(files.get(MARKER_PATH)).toBe('abc123\n');
  });

  it('up to date: matching .xz, lexical.db and marker: neither downloads nor decompresses', async () => {
    const { deps: fileDeps } = makeFileDeps({
      [XZ_PATH]: 'xz',
      [EXTRACTED_PATH]: 'db',
      [MARKER_PATH]: 'abc123\n',
    });
    const deps = makeDeps(fileDeps);
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(downloadedUrls(deps).filter(isDbUrl)).toHaveLength(0);
    expect(deps.extractXzFile).not.toHaveBeenCalled();
    expect(deps.writeTextFile).not.toHaveBeenCalled();
  });

  it('missing lexical.db with a marker present: decompresses', async () => {
    const { deps: fileDeps } = makeFileDeps({ [XZ_PATH]: 'xz', [MARKER_PATH]: 'abc123\n' });
    const deps = makeDeps(fileDeps);
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
  });

  it('writes the marker only after a complete decompression', async () => {
    const { files, deps: fileDeps } = makeFileDeps({ [XZ_PATH]: 'xz', [EXTRACTED_PATH]: 'db' });
    const deps = makeDeps({
      ...fileDeps,
      extractXzFile: vi.fn(async () => {
        throw new Error('decompression cut off');
      }),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps),
    ).rejects.toThrow('decompression cut off');
    expect(deps.writeTextFile).not.toHaveBeenCalled();
    expect(files.has(MARKER_PATH)).toBe(false);
  });

  it('fetches the notice files into the DB directory', async () => {
    // Portions of the DB are UBS material under CC BY-SA 4.0, whose section 3(a)(1) requires the
    // attribution and license notice to travel with the work, and the rest is distributable only
    // under UBS's grant to Paratext. The extension's `assets` directory is
    // copied wholesale into every installer, so landing the notices beside the DB is what actually
    // puts them in front of a user.
    const deps = makeDeps();
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(vi.mocked(deps.downloadFile).mock.calls.filter(([url]) => isNoticeUrl(url))).toEqual([
      [`${RAW_BASE}/LICENSE.md`, path.join(baseOpts.localDbDir, 'LICENSE.md')],
      [`${RAW_BASE}/SOURCE.md`, path.join(baseOpts.localDbDir, 'SOURCE.md')],
    ]);
  });

  // The DB is skipped when a checksum says the local copy is already the right one. A notice file
  // has no checksum, so the only gate available is existence - and a file that EXISTS can still be
  // wrong: a truncated write, or a captive-portal interstitial answered with HTTP 200, would then
  // be kept forever and copied into every installer. They are a few kilobytes, so they are
  // re-fetched every run instead.
  it('DB up to date and notices present: still re-fetches the notices', async () => {
    const deps = makeDeps({
      fileExists: vi.fn(() => true),
      readTextFile: vi.fn(() => 'abc123\n'),
    });
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(downloadedUrls(deps)).toEqual([`${RAW_BASE}/LICENSE.md`, `${RAW_BASE}/SOURCE.md`]);
    // The DB itself is still gated on its checksum - that one is large, and the gate is sound.
    expect(downloadedUrls(deps).filter((url) => !isNoticeUrl(url))).toEqual([]);
    expect(deps.extractXzFile).not.toHaveBeenCalled();
  });

  it('re-downloading the DB re-fetches the notices too', async () => {
    const deps = makeDeps({
      fileExists: vi.fn(() => true),
      fetchRemoteChecksum: vi.fn(async () => 'remote-hash'),
      calculateChecksum: vi
        .fn()
        .mockResolvedValueOnce('local-hash-stale')
        .mockResolvedValueOnce('remote-hash'),
    });
    await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    expect(downloadedUrls(deps).filter(isNoticeUrl)).toEqual([
      `${RAW_BASE}/LICENSE.md`,
      `${RAW_BASE}/SOURCE.md`,
    ]);
  });

  it('strict + 404 on a notice: rethrows rather than packaging the DB bare', async () => {
    const deps = makeDeps({
      downloadFile: vi.fn(async (url: string) => {
        if (url === `${RAW_BASE}/SOURCE.md`) throw new FileNotFoundError(url);
      }),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps),
    ).rejects.toThrow(`${RAW_BASE}/SOURCE.md`);
  });

  it('strict + both notices missing: names every URL, not just the first to fail', async () => {
    // The strict half of the `allSettled` contract. Throwing `failures[0]` alone leaves a
    // maintainer with both files missing publishing the one the message names, re-running, and only
    // then learning about the other - the second round the lenient path also avoids.
    const deps = makeDeps({
      downloadFile: vi.fn(async (url: string) => {
        if (isNoticeUrl(url)) throw new FileNotFoundError(url);
      }),
    });
    let thrown: unknown;
    try {
      await runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps);
    } catch (error: unknown) {
      thrown = error;
    }
    const message = thrown instanceof Error ? thrown.message : String(thrown);
    expect(message).toContain('LICENSE.md');
    expect(message).toContain('SOURCE.md');
    expect(downloadedUrls(deps).filter(isNoticeUrl)).toHaveLength(2);
  });

  it('strict + a non-404 notice failure: fails naming the cause, not just the URL', async () => {
    // The extension README's contract: "expected missing" is the only condition treated leniently,
    // so a connection failure is fatal in both modes - but the message has to say WHY, or a
    // maintainer reads a network outage as an unpublished file and goes looking in the wrong repo.
    const deps = makeDeps({
      downloadFile: vi.fn(async (url: string) => {
        if (isNoticeUrl(url)) throw new Error('socket hang up');
      }),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'paranext' } }, deps),
    ).rejects.toThrow('socket hang up');
  });

  it('lenient + a non-404 notice failure: still fails, per the documented contract', async () => {
    const deps = makeDeps({
      downloadFile: vi.fn(async (url: string) => {
        if (isNoticeUrl(url)) throw new Error('getaddrinfo ENOTFOUND');
      }),
    });
    await expect(
      runDownload({ ...baseOpts, detection: { org: 'tjcouch-sil' } }, deps),
    ).rejects.toThrow('getaddrinfo ENOTFOUND');
  });

  it('lenient + 404 on a notice: warns about the obligation but still prepares the DB', async () => {
    const noticeUrl = `https://raw.githubusercontent.com/tjcouch-sil/dependencies/${REVISION}/lexical-db/LICENSE.md`;
    const warn = vi.fn();
    const deps = makeDeps({
      downloadFile: vi.fn(async (url: string) => {
        if (isNoticeUrl(url)) throw new FileNotFoundError(noticeUrl);
      }),
      warn,
    });
    await runDownload({ ...baseOpts, detection: { org: 'tjcouch-sil' } }, deps);
    expect(deps.extractXzFile).toHaveBeenCalledTimes(1);
    const messages = warn.mock.calls.flat().join('\n');
    expect(messages).toContain(noticeUrl);
    expect(messages).toContain('attribution and license text');
  });

  it('lenient + both notices missing: names every URL it could not fetch', async () => {
    // Every url has to be named. `Promise.all` would reject on the first failure and abandon the
    // fetch still in flight, leaving the warning naming ONE url while telling the maintainer to
    // publish both files - and which one depends on whichever request happens to fail first.
    const warn = vi.fn();
    const deps = makeDeps({
      downloadFile: vi.fn(async (url: string) => {
        if (isNoticeUrl(url)) throw new FileNotFoundError(url);
      }),
      warn,
    });
    await runDownload({ ...baseOpts, detection: { org: 'tjcouch-sil' } }, deps);
    const messages = warn.mock.calls.flat().join('\n');
    expect(messages).toContain('LICENSE.md');
    expect(messages).toContain('SOURCE.md');
    // Both were attempted, rather than the second being abandoned when the first failed.
    expect(downloadedUrls(deps).filter(isNoticeUrl)).toHaveLength(2);
  });

  it('lenient + 404 on a notice: does not claim the DB is missing', async () => {
    // The outer handler's message ("extension will run without lexical data") is about a missing
    // DB. By the time notices are fetched the DB is on disk, so reusing that message would send a
    // reader after the wrong problem.
    const log = vi.fn();
    const deps = makeDeps({
      downloadFile: vi.fn(async (url: string) => {
        if (isNoticeUrl(url)) throw new FileNotFoundError(url);
      }),
      log,
    });
    await runDownload({ ...baseOpts, detection: { org: 'tjcouch-sil' } }, deps);
    const messages = log.mock.calls.flat().join('\n');
    expect(messages).not.toContain('extension will run without lexical data');
    expect(messages).toContain('DB file preparation complete.');
  });
});
