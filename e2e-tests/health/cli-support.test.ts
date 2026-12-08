import { describe, expect, it } from 'vitest';
import { readOptions, selectHistory, toExistingIssues } from './cli-support';
import { run } from './test-helpers';

describe('readOptions', () => {
  it('reads values, and a name without a value as a flag', () => {
    expect(readOptions(['--report', 'r.json', '--verbose', '--out', 'plan.json'])).toEqual({
      report: 'r.json',
      verbose: 'true',
      out: 'plan.json',
    });
    expect(readOptions(['--last'])).toEqual({ last: 'true' });
  });

  it('rejects an argument where an option name is expected', () => {
    expect(() => readOptions(['report.json'])).toThrow('Unexpected argument: report.json');
  });
});

describe('selectHistory', () => {
  it('keeps the records of the suite and branch asked for, and nothing else', () => {
    const wanted = run(1, 'a', { test: 'passed' });
    const files: unknown[] = [
      wanted,
      run(2, 'b', {}, { suite: 'e2e-core' }),
      run(3, 'c', {}, { branch: 'feature' }),
      { ...run(4, 'd', {}), schema: 2 },
      { suite: 'e2e-nightly', branch: 'main', schema: 1 },
      'not a record',
      undefined,
    ];
    expect(selectHistory(files, 'e2e-nightly', 'main')).toEqual([wanted]);
  });
});

describe('toExistingIssues', () => {
  it('reads issues with their state, and leaves out pull requests', () => {
    expect(
      toExistingIssues([
        { number: 1, body: 'open one', state: 'open', state_reason: undefined },
        { number: 2, body: 'closed one', state: 'closed', state_reason: 'not_planned' },
        { number: 3, body: 'a pull request', state: 'open', pull_request: { url: 'x' } },
        // GitHub sends no body for an issue without one
        { number: 4, state: 'open' },
        'noise',
      ]),
    ).toEqual([
      { number: 1, body: 'open one', state: 'open' },
      { number: 2, body: 'closed one', state: 'closed', stateReason: 'not_planned' },
      { number: 4, body: '', state: 'open' },
    ]);
  });
});
