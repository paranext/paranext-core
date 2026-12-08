/**
 * Reduces Playwright JSON reports (one per part of a sharded run) to one {@link RunRecord}.
 *
 * Only the fields read here are typed; the report carries far more (attachments, output, steps).
 */
import {
  KEY_SEPARATOR,
  type Outcome,
  type Parking,
  type RunRecord,
  type TestResult,
} from './run-record';

interface ReportAnnotation {
  type: string;
  description?: string;
}

interface ReportAttempt {
  status?: string;
  duration?: number;
  error?: { message?: string };
  /** Annotations added while the attempt ran, such as a `test.fail()` call in the test body. */
  annotations?: ReportAnnotation[];
}

interface ReportTest {
  /** Playwright's verdict over all attempts: `expected`, `unexpected`, `flaky` or `skipped`. */
  status: string;
  annotations?: ReportAnnotation[];
  results?: ReportAttempt[];
}

interface ReportSpec {
  title: string;
  file: string;
  tests: ReportTest[];
}

interface ReportSuite {
  title: string;
  file?: string;
  specs?: ReportSpec[];
  suites?: ReportSuite[];
}

/** The part of a Playwright JSON report this module reads. */
export interface PlaywrightReport {
  config?: { shard?: { current: number; total: number } | null };
  suites?: ReportSuite[];
}

/** What identifies the run the reports came from; the reports themselves do not carry all of it. */
export type RunIdentity = Omit<RunRecord, 'schema' | 'shardCount' | 'shardsReported' | 'tests'>;

const PARKING_KINDS = ['fixme', 'skip', 'fail'] as const;
const isParkingKind = (type: string): type is Parking['kind'] =>
  PARKING_KINDS.some((kind) => kind === type);

const JIRA_KEY = /\b[A-Z][A-Z0-9]+-\d+\b/;
// Built from a string so the source holds no literal control character
const COLOUR_CODES = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
const MAX_ERROR_LENGTH = 300;

/** The annotation that parks a test, preferring one that gives a reason. */
function readParking(annotations: ReportAnnotation[]): Parking | undefined {
  const parkingAnnotations = annotations.filter((annotation) => isParkingKind(annotation.type));
  const annotation =
    parkingAnnotations.find((candidate) => candidate.description) ?? parkingAnnotations[0];
  if (!annotation || !isParkingKind(annotation.type)) return undefined;
  const reason = annotation.description;
  return {
    kind: annotation.type,
    ...(reason ? { reason } : {}),
    ...(reason && JIRA_KEY.test(reason) ? { ticket: JIRA_KEY.exec(reason)?.[0] } : {}),
  };
}

function firstErrorLine(attempts: ReportAttempt[]): string | undefined {
  const message = [...attempts].reverse().find((attempt) => attempt.error?.message)?.error?.message;
  if (!message) return undefined;
  const line = message
    .replace(COLOUR_CODES, '')
    .split('\n')
    .map((text) => text.trim())
    .find((text) => text !== '');
  return line?.slice(0, MAX_ERROR_LENGTH);
}

function toOutcome(test: ReportTest, parking: Parking | undefined): Outcome {
  const attempts = test.results ?? [];
  switch (test.status) {
    case 'flaky':
      return 'flaky';
    case 'unexpected':
      return 'failed';
    case 'skipped':
      return parking ? 'parked' : 'notRun';
    case 'expected':
      // A `test.fail` test that fails as marked is "expected": it is parked, not passing
      if (parking?.kind === 'fail') return 'parked';
      return attempts.length === 0 ? 'notRun' : 'passed';
    default:
      return 'notRun';
  }
}

function toTestResult(test: ReportTest): TestResult {
  const attempts = test.results ?? [];
  // A call in the test body is reported on the attempt it ran in, a call around the test on the
  // test itself; either parks it
  const parking = readParking([
    ...(test.annotations ?? []),
    ...attempts.flatMap((attempt) => attempt.annotations ?? []),
  ]);
  const outcome = toOutcome(test, parking);
  const error = outcome === 'failed' || outcome === 'flaky' ? firstErrorLine(attempts) : undefined;
  return {
    outcome,
    durationMs: Math.round(attempts.reduce((total, attempt) => total + (attempt.duration ?? 0), 0)),
    ...(error ? { error } : {}),
    ...(outcome === 'parked' && parking ? { parking } : {}),
  };
}

/** How bad an outcome is, to keep the worst one when two projects run the same test. */
const SEVERITY: Record<Outcome, number> = { notRun: 0, parked: 1, passed: 2, flaky: 3, failed: 4 };

function collectTests(
  suite: ReportSuite,
  titlePath: string[],
  tests: Record<string, TestResult>,
): void {
  (suite.specs ?? []).forEach((spec) => {
    const key = [spec.file, ...titlePath, spec.title].join(KEY_SEPARATOR);
    spec.tests.forEach((test) => {
      const result = toTestResult(test);
      const existing = tests[key];
      if (!existing || SEVERITY[result.outcome] > SEVERITY[existing.outcome]) tests[key] = result;
    });
  });
  (suite.suites ?? []).forEach((child) => collectTests(child, [...titlePath, child.title], tests));
}

/**
 * The run record for a run whose parts wrote `reports`. A sharded run passes one report per part
 * that produced one; a part that produced none is simply absent, and the record says so in
 * `shardsReported`.
 *
 * @param expectedShardCount How many parts the run was split into, for a run none of whose reports
 *   say (an unsharded run reports no shard: that counts as one part).
 */
export function toRunRecord(
  reports: PlaywrightReport[],
  identity: RunIdentity,
  expectedShardCount = 1,
): RunRecord {
  const tests: Record<string, TestResult> = {};
  const shardsReported = new Set<number>();
  let shardCount = expectedShardCount;
  reports.forEach((report) => {
    const shard = report.config?.shard;
    shardsReported.add(shard?.current ?? 1);
    if (shard) shardCount = Math.max(shardCount, shard.total);
    // The top-level suites are the spec files; their titles repeat the file name
    (report.suites ?? []).forEach((fileSuite) => collectTests(fileSuite, [], tests));
  });
  return {
    schema: 1,
    ...identity,
    shardCount,
    shardsReported: [...shardsReported].sort((a, b) => a - b),
    tests: Object.fromEntries(Object.entries(tests).sort(([a], [b]) => (a < b ? -1 : 1))),
  };
}
