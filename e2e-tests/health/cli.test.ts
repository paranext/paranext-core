import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeSuite } from './analyze';
import { main } from './cli';
import { buildReport } from './report';
import { type RunRecord } from './run-record';
import { run } from './test-helpers';

const FIND = 'isolated/find/find.spec.ts › Find › finds';

describe('the digest command', () => {
  let directory: string;
  let written: string;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-health-cli-'));
    written = '';
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
      written += String(chunk);
      return true;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  const digestOf = async (history: RunRecord[]) => {
    const file = path.join(directory, 'report.json');
    const report = await buildReport(
      analyzeSuite(history),
      {},
      async () => [],
      '2026-01-03T08:00:00Z',
    );
    fs.writeFileSync(file, JSON.stringify(report));
    await main(['digest', '--report', file]);
    return written;
  };

  it('writes not a single byte when nothing needs action', async () => {
    expect(
      await digestOf([
        run(1, 'a'.repeat(40), { [FIND]: 'passed' }),
        run(2, 'b'.repeat(40), { [FIND]: 'passed' }),
      ]),
    ).toBe('');
  });

  it('writes the digest, ending in a line break, when a test is failing', async () => {
    const digest = await digestOf([
      run(1, 'a'.repeat(40), { [FIND]: 'passed' }),
      run(2, 'b'.repeat(40), { [FIND]: 'failed' }),
    ]);
    expect(digest).toMatch(/^\*\*e2e-nightly\*\* .*\n$/s);
  });
});
