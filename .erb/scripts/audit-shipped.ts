// `npm run audit:shipped`: checks the npm packages the installers ship, and given
// paratext-10-studio's notices the packages its extension zips bundle, against npm's advisory
// database. The checks live in `audit-shipped.util.ts`; this prints their report and sets the exit
// code `exitCodeFor` gives.
import path from 'path';
import {
  auditShipped,
  exitCodeFor,
  formatReport,
  postBulkAdvisories,
  queryAdvisories,
  readOptions,
} from './audit-shipped.util';
import { messageOf } from './third-party-notices/read-json';

const REPO = path.resolve(__dirname, '..', '..');

async function main(): Promise<number> {
  const report = await auditShipped(REPO, readOptions(process.argv.slice(2), process.env), (rows) =>
    queryAdvisories(rows, postBulkAdvisories),
  );
  formatReport(report).forEach((line) => console.log(line));
  return exitCodeFor(report);
}

// The exit code is set rather than passed to `process.exit`, which can cut off output still being
// written to a pipe.
main()
  .then((code) => {
    process.exitCode = code;
    return code;
  })
  .catch((err) => {
    console.error(`The check could not be completed: ${messageOf(err)}`);
    process.exitCode = 2;
  });
