// @vitest-environment node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { build } from 'vite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listDist, readWrittenFiles } from './library-watch.util';
import { recordWrittenFiles, WRITTEN_FILES_LIST_ENV } from './record-written-files.vite-plugin';

describe('recordWrittenFiles', () => {
  let rootDir: string;
  let listFile: string;

  beforeEach(() => {
    rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'record-written-files-'));
    listFile = path.join(rootDir, 'written.txt');
    fs.mkdirSync(path.join(rootDir, 'src'));
    // A dynamic import makes Rollup split out a chunk, so the build writes more than its entries
    fs.writeFileSync(
      path.join(rootDir, 'src', 'index.js'),
      "export const loadChunk = () => import('./chunk.js');\n",
    );
    fs.writeFileSync(path.join(rootDir, 'src', 'chunk.js'), 'export const chunk = 1;\n');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    fs.rmSync(rootDir, { recursive: true, force: true });
  });

  async function buildLibrary(): Promise<void> {
    await build({
      root: rootDir,
      configFile: false,
      logLevel: 'silent',
      plugins: [recordWrittenFiles()],
      build: {
        sourcemap: true,
        minify: false,
        lib: {
          entry: path.join(rootDir, 'src', 'index.js'),
          fileName: (format) => `index.${format === 'es' ? 'js' : format}`,
        },
        rollupOptions: {
          output: [
            { format: 'es', chunkFileNames: '[name].js' },
            { format: 'cjs', chunkFileNames: '[name].cjs' },
          ],
        },
      },
    });
  }

  it('lists every file the build wrote in every format, source maps included', async () => {
    vi.stubEnv(WRITTEN_FILES_LIST_ENV, listFile);

    await buildLibrary();

    const distFiles = listDist(path.join(rootDir, 'dist'));
    expect(distFiles).toEqual(
      expect.arrayContaining(['index.js', 'index.cjs', 'chunk.js', 'chunk.cjs', 'index.js.map']),
    );
    expect(readWrittenFiles(listFile)).toEqual(new Set(distFiles));
  });

  it('writes no list when the environment variable is unset', async () => {
    vi.stubEnv(WRITTEN_FILES_LIST_ENV, undefined);

    await buildLibrary();

    expect(listDist(path.join(rootDir, 'dist'))).toContain('index.js');
    expect(fs.existsSync(listFile)).toBe(false);
  });
});
