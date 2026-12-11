import fs from 'fs';
import path from 'path';

/**
 * Environment variable naming the file that {@link recordWrittenFiles} appends each written path to.
 * Unset, the plugin does nothing, so an ordinary build is unaffected.
 */
export const WRITTEN_FILES_LIST_ENV = 'PT_LIBRARY_WRITTEN_FILES_LIST';

// The parts of Vite's plugin types this plugin uses. Declared here because the `.erb` type check maps
// `vite` to an untyped shim (see `src/@types/shims-vite.d.ts`); Vite accepts the plugin structurally.
type ResolvedConfig = { root: string; build: { outDir: string } };
type OutputOptions = { dir?: string; file?: string };

/**
 * Records every file the build writes, one path relative to the output directory per line, in the
 * file named by {@link WRITTEN_FILES_LIST_ENV}. The library watcher removes what a rebuild did not
 * write; asking the build is the only reliable way to know, since a file rewritten within the
 * filesystem's timestamp resolution keeps its old modification time.
 */
export function recordWrittenFiles() {
  let outDir = '';
  return {
    name: 'record-written-files',
    apply: 'build' as const,
    configResolved(config: ResolvedConfig) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    // Runs once per output format, after that format's files, source maps included, are on disk
    writeBundle(options: OutputOptions, bundle: Record<string, unknown>) {
      const listFile = process.env[WRITTEN_FILES_LIST_ENV];
      if (!listFile) return;
      const bundleDir = options.dir ?? (options.file ? path.dirname(options.file) : outDir);
      const lines = Object.keys(bundle).map(
        (fileName) => `${path.relative(outDir, path.join(bundleDir, fileName))}\n`,
      );
      fs.appendFileSync(listFile, lines.join(''));
    },
  };
}
