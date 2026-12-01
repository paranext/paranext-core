import 'webpack-dev-server';
import path from 'path';
import fs from 'fs';
import webpack from 'webpack';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import chalk from 'chalk';
import { merge } from 'webpack-merge';
import { ChildProcess, execSync, spawn, spawnSync } from 'child_process';
import ReactRefreshWebpackPlugin from '@pmmmwh/react-refresh-webpack-plugin';
import baseConfig from './webpack.config.base';
import webpackPaths from './webpack.paths';
import checkNodeEnv from '../scripts/check-node-env';
import { shouldStartLibraryWatcher } from '../scripts/library-watch/library-watch.util';
import { buildTailwindCssRule, tailwindEntryTest } from './tailwind-css-rule';

// When an ESLint server is running, we can't set the NODE_ENV so we'll check if it's
// at the dev webpack config is not accidentally run in a production environment
if (process.env.NODE_ENV === 'production') {
  checkNodeEnv('development');
}

const port = process.env.PORT || 1212;
const manifest = path.resolve(webpackPaths.dllPath, 'renderer.json');
const skipDLLs =
  module.parent?.filename.includes('webpack.config.renderer.dev.dll') ||
  module.parent?.filename.includes('webpack.config.eslint');

/** Warn if the DLL is not built */
if (!skipDLLs && !(fs.existsSync(webpackPaths.dllPath) && fs.existsSync(manifest))) {
  console.log(
    chalk.black.bgYellow.bold(
      'The DLL files are missing. Sit back while we build them for you with "npm run build-dll"',
    ),
  );
  // `inherit` so the chain's own diagnostics reach the terminal. `execSync` captures stdout by
  // default, and the actionable messages here go there - `check-native-dep`'s native-dependency
  // report, electron-builder's output, the DLL build's. Without this, a chain that exits non-zero
  // shows only nested "Command failed" wrappers that name no cause.
  execSync('npm run postinstall', { stdio: 'inherit' });
}

const configuration: webpack.Configuration = {
  devtool: 'inline-source-map',

  mode: 'development',

  target: ['web', 'electron-renderer'],

  entry: [
    `webpack-dev-server/client?http://localhost:${port}/dist`,
    'webpack/hot/only-dev-server',
    path.join(webpackPaths.srcRendererPath, 'index.tsx'),
  ],

  output: {
    path: webpackPaths.distRendererPath,
    publicPath: '/',
    filename: 'renderer.dev.js',
    library: {
      type: 'umd',
    },
  },

  // Persistent caching, so the dev server's FIRST compile can reuse the previous run's work. The
  // window created by the main process is blank until this compile finishes, so this compile is
  // directly on the path to first paint. Watch rebuilds are unaffected - they run off webpack's
  // in-memory cache, and `buildDependencies` below invalidates the whole cache when anything
  // outside the module graph that shapes the output changes.
  cache: {
    type: 'filesystem',
    // Distinct directory per dev config: all three are `mode: 'development'` with no `cache.name`,
    // so they would share one `default-development` pack if they shared a directory.
    cacheDirectory: path.join(
      webpackPaths.rootPath,
      'node_modules',
      '.cache',
      'webpack-renderer-dev',
    ),
    buildDependencies: {
      config: [__filename, path.resolve(__dirname, 'webpack.config.base.ts')],
      tsconfig: [path.resolve(webpackPaths.rootPath, 'tsconfig.json')],
      // This config reads the DLL manifest at load time and `DllReferencePlugin` bakes its module
      // ids into the output, so a rebuilt DLL must invalidate the cache. Omitted when the DLL is
      // skipped, since `buildDependencies` entries must be files that exist.
      ...(skipDLLs ? {} : { dll: [manifest] }),
      patches: webpackPaths.patchFiles,
    },
    compression: 'gzip',
  },

  module: {
    rules: [
      {
        test: /\.s?(c|a)ss$/,
        resourceQuery: { not: [/raw/] },
        use: [
          'style-loader',
          {
            loader: 'css-loader',
            options: {
              modules: true,
              sourceMap: true,
              importLoaders: 1,
            },
          },
          'sass-loader',
        ],
        include: /\.module\.s?(c|a)ss$/,
      },
      // Core's Tailwind entry: process through @tailwindcss/postcss so the app emits utilities from
      // core's own source (PT-3920). `module.rules` is a flat array (not a `oneOf`), so what keeps
      // this file from also being processed by the general `.css` rule is that rule's
      // `exclude: [..., tailwindEntryTest]` below — not ordering.
      buildTailwindCssRule('style-loader'),
      {
        test: /\.css$/,
        resourceQuery: { not: [/raw/] },
        use: ['style-loader', 'css-loader'],
        exclude: [/\.module\.s?(c|a)ss$/, tailwindEntryTest],
      },
      {
        test: /\.s(c|a)ss$/,
        resourceQuery: { not: [/raw/] },
        use: ['style-loader', 'css-loader', 'sass-loader'],
        exclude: /\.module\.s?(c|a)ss$/,
      },
      // Fonts
      {
        test: /\.(woff|woff2|eot|ttf|otf)$/i,
        resourceQuery: { not: [/raw/] },
        type: 'asset/resource',
      },
      // Images
      {
        test: /\.(png|jpg|jpeg|gif)$/i,
        resourceQuery: { not: [/raw/] },
        type: 'asset/resource',
      },
      // SVG
      {
        test: /\.svg$/,
        resourceQuery: { not: [/raw/] },
        use: [
          {
            loader: '@svgr/webpack',
            options: {
              prettier: false,
              svgo: false,
              svgoConfig: {
                plugins: [{ removeViewBox: false }],
              },
              titleProp: true,
              ref: true,
            },
          },
          'file-loader',
        ],
      },
    ],
  },
  plugins: [
    ...(skipDLLs
      ? []
      : [
          new webpack.DllReferencePlugin({
            context: webpackPaths.dllPath,
            manifest: require(manifest),
            sourceType: 'var',
          }),
        ]),

    new webpack.NoEmitOnErrorsPlugin(),

    /**
     * Create global constants which can be configured at compile time.
     *
     * Useful for allowing different behaviour between development builds and release builds
     *
     * NODE_ENV should be production so that modules do not perform certain development checks
     *
     * By default, use 'development' as NODE_ENV. This can be overridden with 'staging', for
     * example, by changing the ENV variables in the npm scripts
     */
    new webpack.EnvironmentPlugin({
      NODE_ENV: 'development',
    }),

    new webpack.LoaderOptionsPlugin({
      debug: true,
    }),

    new ReactRefreshWebpackPlugin(),

    new HtmlWebpackPlugin({
      filename: path.join('index.html'),
      template: path.join(webpackPaths.srcRendererPath, 'index.ejs'),
      minify: {
        collapseWhitespace: true,
        removeAttributeQuotes: true,
        removeComments: true,
      },
      isBrowser: false,
      env: process.env.NODE_ENV,
      isDevelopment: process.env.NODE_ENV !== 'production',
      nodeModules: webpackPaths.appNodeModulesPath,
    }),

    new webpack.DefinePlugin({
      'process.type': '"renderer"',
      'webpackRenderer.isPackaged': 'false',
    }),
  ],

  node: {
    __dirname: false,
    __filename: false,
  },

  devServer: {
    // Loopback-only, so the server is unreachable off-machine and no firewall prompt is raised.
    // Bind by NAME rather than the `127.0.0.1` literal: webpack-dev-server passes `host` through
    // verbatim as the injected HMR client's `hostname`, and the page itself is served from
    // `http://localhost:${port}` (`resolveHtmlPath`). A literal here makes that client dial
    // `ws://127.0.0.1:${port}/ws`, which the server's own same-origin check rejects with
    // `Invalid Host/Origin header` and closes — a ~1s reconnect loop whose every close sends the
    // error overlay a `DISMISS`, wiping genuine compile errors off the screen. The manual client
    // entry above resolves its socket URL from the page origin, so HMR keeps working and the loop
    // is easy to miss. Same reasoning as the PAPI websocket's bind — see
    // `adr-papi-websocket-hostname-bind` in `.context/standards/Architecture-Decisions.md`.
    host: 'localhost',
    port,
    compress: true,
    hot: true,
    headers: { 'Access-Control-Allow-Origin': '*' },
    static: {
      publicPath: '/',
    },
    historyApiFallback: {
      verbose: true,
    },
    setupMiddlewares(middlewares) {
      type ChildProcessInfo = { process: ChildProcess | null; name: string };
      const childProcessInfos: ChildProcessInfo[] = [];

      console.log('Starting preload.js builder...');
      childProcessInfos.push({
        process: spawn('npm run start:preload', {
          shell: true,
          stdio: 'inherit',
        }),
        name: 'Preload Builder',
      });

      console.log('Starting extensions builder...');
      childProcessInfos.push({
        process: spawn('npm run start:extensions', {
          shell: true,
          stdio: 'inherit',
        }),
        name: 'Extension Builder',
      });

      // Not linked into `childProcessInfos`: when a linked process closes, all of them are killed
      // and `npm start` exits. The library watcher is a convenience; if it stops, the app keeps
      // running without library hot reload.
      if (shouldStartLibraryWatcher(process.env)) {
        console.log('Starting library watcher...');
        const isWindows = process.platform === 'win32';
        // On POSIX the watcher leads its own process group, so the whole tree (shell, npm, tsx) can
        // be ended at once. Killing only the shell would orphan the watcher.
        const libraryWatcher = spawn('npm run start:libraries', {
          shell: true,
          stdio: 'inherit',
          detached: !isWindows,
        });
        let isLibraryWatcherClosed = false;
        let isStoppingLibraryWatcher = false;
        const stopLibraryWatcher = () => {
          const { pid } = libraryWatcher;
          if (pid === undefined || isLibraryWatcherClosed) return;
          isStoppingLibraryWatcher = true;
          try {
            if (isWindows) spawnSync('taskkill', ['/pid', String(pid), '/T', '/F']);
            else process.kill(-pid, 'SIGTERM');
          } catch {
            // Already gone
          }
        };
        libraryWatcher.on('close', (code) => {
          isLibraryWatcherClosed = true;
          if (isStoppingLibraryWatcher) return;
          console.warn(
            `Library watcher stopped (code ${code}). Library changes will not reload until npm start restarts.`,
          );
        });
        libraryWatcher.on('error', (watcherError) => console.error(watcherError));
        process.on('exit', stopLibraryWatcher);
        // The watcher is in its own process group, so a terminal's Ctrl+C does not reach it. These
        // listeners only stop it: webpack-dev-server's own SIGINT and SIGTERM listeners still close
        // the compiler (which writes the persistent cache) and exit.
        process.on('SIGINT', stopLibraryWatcher);
        process.on('SIGTERM', stopLibraryWatcher);
        // webpack-dev-server does not handle SIGHUP, and listening for it replaces Node's default of
        // exiting, so exit as that default would (128 + 1)
        process.on('SIGHUP', () => {
          stopLibraryWatcher();
          process.exit(129);
        });
      } else {
        console.log('Library watcher not started (CI, E2E, or PT_NO_LIBRARY_WATCH=true).');
      }

      // When running E2E tests, Playwright launches Electron directly via electron.launch().
      // Skip spawning start:main to avoid a second Electron instance conflicting with the
      // test-managed one.
      if (!process.env.SKIP_START_MAIN) {
        console.log('Starting Main Process...');
        let args = ['run', 'start:main'];
        if (process.env.MAIN_ARGS) {
          args = args.concat(['--', ...process.env.MAIN_ARGS.matchAll(/"[^"]+"|[^\s"]+/g)].flat());
        }
        // One command string: with `shell: true` Node joins an args array with spaces unescaped
        // anyway, and Node.js 24 deprecates passing the array (DEP0190). The MAIN_ARGS tokens keep
        // their own quotes from the match above.
        childProcessInfos.push({
          process: spawn(['npm', ...args].join(' '), {
            shell: true,
            stdio: 'inherit',
          }),
          name: 'Main',
        });
      } else {
        console.log('SKIP_START_MAIN is set — skipping start:main (Playwright manages Electron).');
      }

      function tryKillChildProcess(
        childProcessInfo: ChildProcessInfo,
        code: number,
        closingProcessName: string,
      ) {
        try {
          if (childProcessInfo.process) childProcessInfo.process.kill(code);
        } catch (e) {
          console.error(
            `${childProcessInfo.name} threw an error during closing of ${closingProcessName}! ${e}`,
          );
        }
      }

      // Link processes to each others' lifecycles
      childProcessInfos.forEach((childProcessInfo, i) => {
        if (childProcessInfo.process)
          childProcessInfo.process
            .on('close', (code: number) => {
              console.log(`${childProcessInfo.name} is closing!`);
              // Null to interact with external API
              // eslint-disable-next-line no-null/no-null
              childProcessInfo.process = null;
              // Close all other child processes and exit the main process
              childProcessInfos.forEach((otherProcessInfo, j) => {
                // Kill all processes but the one that is closing
                if (i !== j) tryKillChildProcess(otherProcessInfo, code, childProcessInfo.name);
              });
              process.exit(code);
            })
            .on('error', (spawnError) => console.error(spawnError));
      });

      // When this process closes, make sure all other processes shut down
      process.on('close', (code: number) => {
        console.log('Renderer (parent process) is closing!');
        childProcessInfos.forEach((childProcessInfo) =>
          tryKillChildProcess(childProcessInfo, code, 'Renderer (parent process)'),
        );
      });
      return middlewares;
    },
  },
};

const rendererConfig = merge(baseConfig, configuration);
export default rendererConfig;
