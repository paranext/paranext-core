import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  areTypeBundlesStale,
  createSerialDebouncedRunner,
  findStaleDistFiles,
  formatInterruptedStepsWarning,
  getLibraryWatcherSkipReason,
  listDist,
  readDistScripts,
  readFileContents,
  readWrittenFiles,
  shouldStartLibraryWatcher,
  watchForParentExit,
} from './library-watch.util';

describe('shouldStartLibraryWatcher', () => {
  it('starts by default', () => {
    expect(shouldStartLibraryWatcher({})).toBe(true);
  });

  it.each([{ CI: 'true' }, { CI: '1' }, { PT_NO_LIBRARY_WATCH: 'true' }])(
    'does not start with %o',
    (env) => {
      expect(shouldStartLibraryWatcher(env)).toBe(false);
    },
  );

  it('starts when only start:main is skipped, as when Electron is launched by hand', () => {
    expect(shouldStartLibraryWatcher({ SKIP_START_MAIN: '1' })).toBe(true);
  });

  it.each([{ CI: 'false' }, { CI: '0' }, { CI: '' }, { CI: 'FALSE' }])(
    'starts with %o, which turns the flag off',
    (env) => {
      expect(shouldStartLibraryWatcher(env)).toBe(true);
    },
  );
});

describe('getLibraryWatcherSkipReason', () => {
  it('names the variable that turned the watcher off', () => {
    expect(getLibraryWatcherSkipReason({ CI: 'true' })).toBe('CI=true');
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

describe('createSerialDebouncedRunner isBusy', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is busy from the request until the run, and any run it queued, finishes', async () => {
    let finishRun = () => {};
    const run = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishRun = resolve;
        }),
    );
    const runner = createSerialDebouncedRunner(run, 2000);
    expect(runner.isBusy()).toBe(false);

    runner.request();
    expect(runner.isBusy()).toBe(true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(run).toHaveBeenCalledOnce();
    // Running, with nothing else requested
    expect(runner.isBusy()).toBe(true);
    runner.request();
    await vi.advanceTimersByTimeAsync(2000);

    finishRun();
    await vi.advanceTimersByTimeAsync(0);
    // The request made during the run is still waiting to start
    expect(runner.isBusy()).toBe(true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(run).toHaveBeenCalledTimes(2);
    finishRun();
    await vi.advanceTimersByTimeAsync(0);
    expect(runner.isBusy()).toBe(false);
  });

  it('is not busy after a failed run', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const runner = createSerialDebouncedRunner(async () => {
      throw new Error('build failed');
    }, 2000);

    runner.request();
    await vi.advanceTimersByTimeAsync(2000);

    expect(runner.isBusy()).toBe(false);
    consoleError.mockRestore();
  });
});

describe('formatInterruptedStepsWarning', () => {
  it('says nothing when no step was cut short', () => {
    expect(formatInterruptedStepsWarning([], [])).toBeUndefined();
  });

  it('names every interrupted step and the commands to rerun, in order', () => {
    const warning = formatInterruptedStepsWarning(
      ['[platform-bible-utils] type bundle', '[platform-bible-react] dist/ JavaScript'],
      ['npm run build:pbu', 'npm run build:pbr'],
    );

    expect(warning).toContain('  - [platform-bible-utils] type bundle');
    expect(warning).toContain('  - [platform-bible-react] dist/ JavaScript');
    expect(warning).toContain('Before committing, run: npm run build:pbu && npm run build:pbr');
  });
});

describe('findStaleDistFiles', () => {
  it('lists files the build did not write', () => {
    expect(
      findStaleDistFiles(['index.js', 'resizable.js', 'index.js.map'], new Set(['index.js'])),
    ).toEqual(['resizable.js', 'index.js.map']);
  });

  it('keeps every file the build wrote, however recently it was last written', () => {
    expect(
      findStaleDistFiles(['index.js', 'index.cjs'], new Set(['index.js', 'index.cjs'])),
    ).toEqual([]);
  });

  it('never lists type bundles, which a separate step writes', () => {
    expect(
      findStaleDistFiles(['index.d.ts', 'experimental.d.ts', 'index.js'], new Set(['index.js'])),
    ).toEqual([]);
  });
});

describe('listDist and readWrittenFiles on real files', () => {
  let tempDir: string;
  let distDir: string;
  let listFile: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'library-watch-'));
    distDir = path.join(tempDir, 'dist');
    listFile = path.join(tempDir, 'written.txt');
  });
  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  function writeDistFile(relativePath: string): void {
    const filePath = path.join(distDir, relativePath);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, relativePath);
  }

  it('picks the nested and top-level files a build did not write, never a type bundle', () => {
    ['index.js', 'old-chunk.js', 'nested/old-chunk.cjs', 'index.d.ts'].forEach(writeDistFile);
    fs.writeFileSync(listFile, 'index.js\r\n');

    const writtenFiles = readWrittenFiles(listFile);

    expect(writtenFiles).toEqual(new Set(['index.js']));
    expect(findStaleDistFiles(listDist(distDir), writtenFiles ?? new Set()).sort()).toEqual(
      ['nested/old-chunk.cjs', 'old-chunk.js'].map((file) => path.normalize(file)).sort(),
    );
  });

  it('lists nothing for a dist/ that does not exist yet', () => {
    expect(listDist(distDir)).toEqual([]);
  });

  it('reads a missing or empty list as no list, never as "the build wrote nothing"', () => {
    expect(readWrittenFiles(listFile)).toBeUndefined();
    fs.writeFileSync(listFile, '\n');
    expect(readWrittenFiles(listFile)).toBeUndefined();
  });
});

describe('areTypeBundlesStale', () => {
  let libraryDir: string;
  let bundlePaths: string[];
  let srcDir: string;

  beforeEach(() => {
    libraryDir = fs.mkdtempSync(path.join(os.tmpdir(), 'library-watch-types-'));
    srcDir = path.join(libraryDir, 'src');
    bundlePaths = ['index.d.ts', 'experimental.d.ts'].map((bundle) =>
      path.join(libraryDir, 'dist', bundle),
    );
  });
  afterEach(() => {
    fs.rmSync(libraryDir, { recursive: true, force: true });
  });

  function writeFile(filePath: string, modifiedAtSeconds: number): void {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, '');
    fs.utimesSync(filePath, modifiedAtSeconds, modifiedAtSeconds);
  }

  it('is current when every source file is older than every bundle', () => {
    writeFile(path.join(srcDir, 'index.ts'), 1000);
    writeFile(path.join(srcDir, 'components', 'button.tsx'), 1000);
    bundlePaths.forEach((bundlePath) => writeFile(bundlePath, 2000));

    expect(areTypeBundlesStale(bundlePaths, srcDir)).toBe(false);
  });

  it('is stale when a nested source file is newer than the oldest bundle', () => {
    writeFile(path.join(srcDir, 'index.ts'), 1000);
    writeFile(path.join(srcDir, 'components', 'button.tsx'), 2500);
    writeFile(bundlePaths[0], 3000);
    writeFile(bundlePaths[1], 2000);

    expect(areTypeBundlesStale(bundlePaths, srcDir)).toBe(true);
  });

  it('is stale when a source file has the same time as a bundle', () => {
    writeFile(path.join(srcDir, 'index.ts'), 2000);
    bundlePaths.forEach((bundlePath) => writeFile(bundlePath, 2000));

    expect(areTypeBundlesStale(bundlePaths, srcDir)).toBe(true);
  });

  it('is stale when a bundle is missing', () => {
    writeFile(path.join(srcDir, 'index.ts'), 1000);
    writeFile(bundlePaths[0], 2000);

    expect(areTypeBundlesStale(bundlePaths, srcDir)).toBe(true);
  });

  it('is stale when the source folder cannot be read', () => {
    bundlePaths.forEach((bundlePath) => writeFile(bundlePath, 2000));

    expect(areTypeBundlesStale(bundlePaths, srcDir)).toBe(true);
  });
});

describe('readFileContents', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'library-watch-read-'));
  });
  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('reads each file, with undefined for one that does not exist', () => {
    fs.writeFileSync(path.join(tempDir, 'index.d.ts'), 'export {};\n');

    expect(
      readFileContents([path.join(tempDir, 'index.d.ts'), path.join(tempDir, 'missing.d.ts')]),
    ).toEqual(['export {};\n', undefined]);
  });
});

describe('readDistScripts', () => {
  let distDir: string;

  beforeEach(() => {
    distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'library-watch-scripts-'));
  });
  afterEach(() => {
    fs.rmSync(distDir, { recursive: true, force: true });
  });

  it('maps each script to its contents, leaving out type bundles and source maps', () => {
    fs.mkdirSync(path.join(distDir, 'nested'));
    fs.writeFileSync(path.join(distDir, 'index.js'), 'esm');
    fs.writeFileSync(path.join(distDir, 'nested', 'chunk.cjs'), 'cjs');
    fs.writeFileSync(path.join(distDir, 'index.js.map'), '{}');
    fs.writeFileSync(path.join(distDir, 'index.d.ts'), 'export {};');

    expect(readDistScripts(distDir)).toEqual(
      new Map([
        ['index.js', 'esm'],
        [path.join('nested', 'chunk.cjs'), 'cjs'],
      ]),
    );
  });
});

describe('watchForParentExit', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls onGone once, at the first check that finds the parent gone', () => {
    let isParentAlive = true;
    const isAlive = vi.fn(() => isParentAlive);
    const onGone = vi.fn();
    watchForParentExit(1234, isAlive, onGone, 2000);

    vi.advanceTimersByTime(4000);
    expect(isAlive).toHaveBeenCalledWith(1234);
    expect(onGone).not.toHaveBeenCalled();

    isParentAlive = false;
    vi.advanceTimersByTime(2000);
    expect(onGone).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(10000);
    expect(onGone).toHaveBeenCalledOnce();
  });

  it('stops checking when told to', () => {
    const isAlive = vi.fn(() => false);
    const onGone = vi.fn();
    const stop = watchForParentExit(1234, isAlive, onGone, 2000);

    stop();
    vi.advanceTimersByTime(10000);

    expect(isAlive).not.toHaveBeenCalled();
    expect(onGone).not.toHaveBeenCalled();
  });
});
