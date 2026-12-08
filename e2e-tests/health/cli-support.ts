/** The parts of the command line that decide something, kept apart from the file and network access. */
import { type ExistingIssue } from './issues';
import { type RunRecord } from './run-record';

/**
 * Options given as `--name value`; a name with no value is the flag `"true"`.
 *
 * @throws When an argument is not an option name where one is expected.
 */
export function readOptions(args: string[]): Record<string, string> {
  const options: Record<string, string> = {};
  for (let index = 0; index < args.length; index += 1) {
    const name = args[index];
    if (!name.startsWith('--')) throw new Error(`Unexpected argument: ${name}`);
    const value = args[index + 1];
    if (value === undefined || value.startsWith('--')) options[name.slice(2)] = 'true';
    else {
      options[name.slice(2)] = value;
      index += 1;
    }
  }
  return options;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && !!value;

/**
 * The run records among `files` that belong to one suite on one branch. Anything else in the
 * history directory (another suite's records, a file in a format this version does not read) is
 * left out rather than misread.
 */
export function selectHistory(files: unknown[], suite: string, branch: string): RunRecord[] {
  return files.filter(
    (file): file is RunRecord =>
      isRecord(file) &&
      file.schema === 1 &&
      file.suite === suite &&
      file.branch === branch &&
      typeof file.runId === 'number' &&
      isRecord(file.tests),
  );
}

/**
 * The issues in one page of GitHub's issue listing. The listing mixes in pull requests, which are
 * not issues to this tooling.
 */
export function toExistingIssues(page: unknown[]): ExistingIssue[] {
  return page.flatMap((item) => {
    if (!isRecord(item) || typeof item.number !== 'number' || item.pull_request) return [];
    return [
      {
        number: item.number,
        body: typeof item.body === 'string' ? item.body : '',
        state: item.state === 'closed' ? 'closed' : 'open',
        ...(typeof item.state_reason === 'string' ? { stateReason: item.state_reason } : {}),
      },
    ];
  });
}
