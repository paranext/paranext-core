/**
 * `npm run start:main`: watch-build the main process and run Electron under electronmon, passing
 * this script's arguments on to Electron (`npm run start:main -- --remote-debugging-port=9223`, or
 * `MAIN_ARGS` through `npm start`).
 *
 * Uses concurrently's API rather than its CLI so the pass-through arguments can be quoted for the
 * shell that runs them; see `start-main.util.ts` for why the CLI's `{@}` placeholder breaks them on
 * Windows. Runs under bare `node` with type stripping.
 */

const concurrently = require('concurrently');
// Explicit `.ts`: this runs under bare `node` with type stripping, where extensionless resolution
// of a TypeScript file does not work.
const { buildShellCommand } = require('./start-main.util.ts');

const electronArgs = process.argv.slice(2);

const { result } = concurrently(
  [
    'cross-env NODE_ENV=development TS_NODE_TRANSPILE_ONLY=true webpack --watch --config ./.erb/configs/webpack.config.main.dev.ts',
    buildShellCommand('electronmon .', electronArgs, process.platform),
  ],
  // Same as the CLI's `-k`: when either process exits, stop the other
  { killOthers: ['failure', 'success'] },
);

result.then(() => process.exit(0)).catch(() => process.exit(1));
