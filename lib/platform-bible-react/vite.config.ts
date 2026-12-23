import path from 'path';
import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';
import react from '@vitejs/plugin-react-swc';
import tailwindcss from '@tailwindcss/postcss';
import packageInfo from './package.json';
import rootPackageInfo from '../../package.json';
import { injectCss } from './scripts/inject-css.vite-plugin';
import { recordWrittenFiles } from '../../.erb/scripts/library-watch/record-written-files.vite-plugin';

// peerDependencies might not be in package.json, but that's fine. Just account for that
const packageInfoFull: typeof packageInfo & {
  peerDependencies?: Record<string, unknown>;
} = packageInfo;
const rootPackageInfoFull: typeof rootPackageInfo & {
  peerDependencies?: Record<string, unknown>;
} = rootPackageInfo;

const config = defineConfig({
  base: './',
  plugins: [
    tsconfigPaths(),
    react(),
    // Inserts the platform-bible-react styles after all other style tags, so the color variables and
    // tailwind classes from platform-bible-react override those from extensions for consistency, and
    // in import order, so the build is the same however loaded the machine is.
    injectCss(),
    // Lists what each build wrote, for the library watcher that `npm start` runs; inert otherwise
    recordWrittenFiles(),
  ],
  // `minify: false` below does not reach the CSS: `@tailwindcss/postcss` minifies by itself when
  // NODE_ENV is production, which would put the whole stylesheet on one line of every entry. Set
  // here rather than in postcss.config.js, which is a region shared with the extension templates;
  // an inline `css.postcss` replaces that file for this build.
  css: { postcss: { plugins: [tailwindcss({ optimize: { minify: false } })] } },
  build: {
    // Source maps are generated on every build but gitignored: they are single-line files that
    // would conflict on every change. Never toggle this by environment; the committed scripts must
    // end with the same `sourceMappingURL` comment whether or not a map exists.
    sourcemap: true,
    // Unminified output keeps `dist/` line-based, so git can merge unrelated library changes.
    minify: false,
    lib: {
      entry: {
        index: path.resolve(__dirname, 'src/index.ts'),
        experimental: path.resolve(__dirname, 'src/experimental.ts'),
      },
      fileName: (format, entryName) => `${entryName}.${format === 'es' ? 'js' : format}`,
    },
    rollupOptions: {
      external: [
        ...Object.keys(packageInfoFull.peerDependencies ?? {}),
        ...Object.keys(packageInfoFull.dependencies ?? {}),
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        ...Object.keys(rootPackageInfoFull.peerDependencies ?? {}),
        ...Object.keys(rootPackageInfoFull.dependencies ?? {}),
      ],
      // Chunk names carry no content hash, so a changed chunk keeps its file name instead of two
      // branches adding different files. CommonJS needs `.cjs` because the package is ESM.
      // Internal exports between entries and chunks keep their real names: the short names Rollup
      // would assign shift when one is added, rewriting every entry's import line.
      output: [
        {
          format: 'es',
          chunkFileNames: '[name].js',
          minifyInternalExports: false,
          globals: { react: 'React', 'react-dom': 'ReactDOM' },
        },
        {
          format: 'cjs',
          chunkFileNames: '[name].cjs',
          globals: { react: 'React', 'react-dom': 'ReactDOM' },
        },
      ],
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
  },
});
export default config;
