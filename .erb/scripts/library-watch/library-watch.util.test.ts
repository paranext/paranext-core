import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createSerialDebouncedRunner,
  findStaleDistFiles,
  getLibraryWatcherSkipReason,
  listDist,
  shouldStartLibraryWatcher,
} from './library-watch.util';

describe('shouldStartLibraryWatcher', () => {
  it('starts by default', () => {
    expect(shouldStartLibraryWatcher({})).toBe(true);
  });

  it.each([{ SKIP_START_MAIN: '1' }, { CI: 'true' }, { CI: '1' }, { PT_NO_LIBRARY_WATCH: 'true' }])(
    'does not start with %o',
    (env) => {
      expect(shouldStartLibraryWatcher(env)).toBe(false);
    },
  );

  it.each([{ CI: 'false' }, { CI: '0' }, { CI: '' }, { CI: 'FALSE' }, { SKIP_START_MAIN: '0' }])(
    'starts with %o, which turns the flag off',
    (env) => {
      expect(shouldStartLibraryWatcher(env)).toBe(true);
    },
  );
});

describe('getLibraryWatcherSkipReason', () => {
  it('names the variable that turned the watcher off', () => {
    expect(getLibraryWatcherSkipReason({ CI: 'true' })).toBe('CI=true');
    expect(getLibraryWatcherSkipReason({ SKIP_START_MAIN: '1' })).toBe(
      'SKIP_START_MAIN is set (E2E)',
    );
    expect(getLibraryWatcherSkipReason({ PT_NO_LIBRARY_WATCH: 'true' })).toBe(
      'PT_NO_LIBRARY_WATCH=true',
    );
  });

  it('is undefined when the watcher should start', () => {
    expect(getLibraryWatcherSkipReason({ CI: 'false' })).toBeUndefined();
  });
});

describe('createSerialDebouncedRunner', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('collapses requests within the delay into one run', async () => {
    const run = vi.fn(async () => {});
    const runner = createSerialDebouncedRunner(run, 2000);
    runner.request();
    await vi.advanceTimersByTimeAsync(1500);
    runner.request();
    await vi.advanceTimersByTimeAsync(1999);
    expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('never runs two at once, and runs once more after a request made during a run', async () => {
    let active = 0;
    let maxActive = 0;
    const run = vi.fn(async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 5000);
      });
      active -= 1;
    });
    const runner = createSerialDebouncedRunner(run, 2000);
    runner.request();
    await vi.advanceTimersByTimeAsync(2000); // run 1 starts
    runner.request();
    runner.request();
    await vi.advanceTimersByTimeAsync(2000); // debounce fires during run 1
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(3000); // run 1 ends, follow-up requested
    await vi.advanceTimersByTimeAsync(2000); // follow-up starts
    expect(run).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(5000);
    expect(maxActive).toBe(1);
  });

  it('keeps running after a failed run', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const run = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('type error'))
      .mockResolvedValue(undefined);
    const runner = createSerialDebouncedRunner(run, 2000);
    runner.request();
    await vi.advanceTimersByTimeAsync(2000);
    expect(consoleError).toHaveBeenCalled();
    runner.request();
    await vi.advanceTimersByTimeAsync(2000);
    expect(run).toHaveBeenCalledTimes(2);
    consoleError.mockRestore();
  });
});

describe('findStaleDistFiles', () => {
  it('lists files the build did not rewrite', () => {
    const before = new Map([
      ['index.js', 100],
      ['resizable.js', 100],
    ]);
    const after = new Map([
      ['index.js', 200],
      ['resizable.js', 100],
    ]);
    expect(findStaleDistFiles(before, after)).toEqual(['resizable.js']);
  });

  it('keeps files the build created', () => {
    const after = new Map([['scripture-util.js', 200]]);
    expect(findStaleDistFiles(new Map(), after)).toEqual([]);
  });

  it('never lists type bundles, which a separate step writes', () => {
    const before = new Map([
      ['index.d.ts', 100],
      ['experimental.d.ts', 100],
      ['index.js', 100],
    ]);
    const after = new Map([
      ['index.d.ts', 100],
      ['experimental.d.ts', 100],
      ['index.js', 200],
    ]);
    expect(findStaleDistFiles(before, after)).toEqual([]);
  });
});

describe('listDist and findStaleDistFiles on real files', () => {
  let distDir: string;

  beforeEach(() => {
    distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'library-watch-dist-'));
  });
  afterEach(() => {
    fs.rmSync(distDir, { recursive: true, force: true });
  });

  function writeFile(relativePath: string, modifiedAtSeconds: number): void {
    const filePath = path.join(distDir, relativePath);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, relativePath);
    fs.utimesSync(filePath, modifiedAtSeconds, modifiedAtSeconds);
  }

  it('picks only the files a build left untouched, never a type bundle', () => {
    writeFile('index.js', 1000);
    writeFile('old-chunk.js', 1000);
    writeFile('nested/old-chunk.cjs', 1000);
    writeFile('index.d.ts', 1000);
    const before = listDist(distDir);

    // The build rewrites index.js and adds a new chunk; the type bundle is written separately.
    writeFile('index.js', 2000);
    writeFile('new-chunk.js', 2000);
    const after = listDist(distDir);

    expect(findStaleDistFiles(before, after).sort()).toEqual(
      ['nested/old-chunk.cjs', 'old-chunk.js'].map((file) => path.normalize(file)).sort(),
    );
  });

  it('lists nothing for a dist/ that does not exist yet', () => {
    expect(listDist(path.join(distDir, 'missing')).size).toBe(0);
  });
});
