/**
 * Decides which GitHub issues a health report calls for: one per incident, one per flaky test. The
 * plan is plain data; `cli.ts` prints it (the default) or carries it out.
 *
 * An issue is found again through a hidden marker in its body, never through its title, so a title
 * can be edited by hand and a second run never files a duplicate.
 */
import { type TestHealth } from './analyse';
import { type HealthReport, type IncidentReport } from './report';
import { KEY_SEPARATOR, specFileOfKey, titleOfKey } from './run-record';
import { type Suspect, type SuspectReason } from './suspects';

/** An open issue, as far as planning needs it. */
export interface ExistingIssue {
  number: number;
  title: string;
  body: string;
}

export type IssueAction =
  | { kind: 'create'; title: string; body: string; labels: string[] }
  | { kind: 'update'; number: number; body: string }
  | { kind: 'close'; number: number; comment: string };

export const INCIDENT_LABEL = 'e2e-failing';
export const FLAKY_LABEL = 'e2e-flaky';

const MARKER = /<!-- e2e-health (incident|flaky) ([^\n]+?) -->/;
const marker = (kind: 'incident' | 'flaky', suite: string, id: string) =>
  `<!-- e2e-health ${kind} ${suite} ${id} -->`;

const MAX_MENTIONS = 3;
const MAX_TITLE_SPECS = 2;
/** A suspect at or above this score touches what the failing tests are about. */
const CLOSE_SUSPECT_SCORE = 4;

const shortSha = (sha: string) => sha.slice(0, 7);
const day = (iso: string) => iso.slice(0, 10);
const specName = (file: string) => file.split('/').pop() ?? file;

const REASON_TEXT: Record<SuspectReason, string> = {
  onlyChange: 'the only change in the range',
  changedTheSpec: 'changes the failing spec or its helpers',
  changedTestedCode: 'changes code these specs are about',
  changedTestSupport: 'changes shared e2e support code',
  changedDrivenCode: 'changes code these specs pass through',
  unpinnedDependency: 'a dependency built from a moving branch changed',
  inRange: 'in the range, nothing closer',
};

/** A mention notifies its target, so only suspects the ranking can stand behind are mentioned. */
function mentionable(incident: IncidentReport): Suspect[] {
  const withLogin = incident.suspects.filter(
    (suspect) => suspect.change.authorLogin && !suspect.change.repository,
  );
  if (incident.confidence === 'single') return withLogin.slice(0, 1);
  if (incident.confidence === 'ranked')
    return withLogin
      .filter((suspect) => suspect.score >= CLOSE_SUSPECT_SCORE)
      .slice(0, MAX_MENTIONS);
  return [];
}

function changeLink(suspect: Suspect, repository: string): string {
  const { change } = suspect;
  const home = change.repository ?? repository;
  if (change.pullRequest) {
    // A pull request of this repository links itself from "#n"; one elsewhere needs the full form
    return change.repository ? `${home}#${change.pullRequest}` : `#${change.pullRequest}`;
  }
  return `[\`${shortSha(change.sha)}\`](https://github.com/${home}/commit/${change.sha})`;
}

function suspectRow(suspect: Suspect, repository: string): string {
  const { change } = suspect;
  let author = 'unknown';
  if (change.authorLogin) author = `\`${change.authorLogin}\``;
  else if (change.authorName) author = change.authorName;
  const reasons = suspect.reasons.map((reason) => REASON_TEXT[reason]).join('; ');
  const evidence =
    suspect.evidenceFiles.length > 0
      ? ` (${suspect.evidenceFiles.map((file) => `\`${file}\``).join(', ')})`
      : '';
  const title = change.title.replace(/\|/g, '\\|');
  return `| ${changeLink(suspect, repository)} | ${title} | ${author} | ${reasons}${evidence} |`;
}

function suspectsSection(incident: IncidentReport, repository: string): string[] {
  if (!incident.lastPassed) {
    return [
      '### Where to look',
      '',
      'These tests have failed in every run on record, so there is no range of changes to name. ' +
        'Whoever knows the area best is the right person to pick this up.',
    ];
  }
  const range = incident.compareUrl
    ? `[${shortSha(incident.lastPassed.sha)}...${shortSha(incident.failingSince.sha)}](${incident.compareUrl})`
    : `\`${shortSha(incident.failingSince.sha)}\``;
  if (incident.suspects.length === 0) {
    return [
      '### Where to look',
      '',
      `The last passing run and the first failing run tested the same commit (${range}), and no ` +
        'dependency built from a moving branch changed between them. Nothing was merged in between, ' +
        'so treat these tests as flaky until shown otherwise.',
    ];
  }
  const lead: Record<IncidentReport['confidence'], string> = {
    single: `One change was merged between the last passing run and the first failing one (${range}), so it is the place to start.`,
    ranked: `${incident.suspects.length} changes were merged between the last passing run and the first failing one (${range}). Those listed first touch what the failing tests are about.`,
    unranked: `${incident.suspects.length} changes were merged between the last passing run and the first failing one (${range}). None stands out, so this needs someone to look before it has an owner.`,
    none: `No change to this repository was merged between the last passing run and the first failing one (${range}); only the dependency changes below.`,
  };
  const mentions = mentionable(incident).map((suspect) => `@${suspect.change.authorLogin}`);
  return [
    '### Where to look',
    '',
    incident.addedFailing
      ? `These tests were added already failing: they first appear in the first failing run. ${lead[incident.confidence]}`
      : lead[incident.confidence],
    '',
    '| Change | Title | Author | Why it is listed |',
    '| --- | --- | --- | --- |',
    ...incident.suspects.map((suspect) => suspectRow(suspect, repository)),
    '',
    'This list is where to look first, not a verdict: being in the range is all it takes to be listed.',
    ...(mentions.length > 0
      ? [
          '',
          `${mentions.join(' ')}: could you take a look? If it is yours, fix it or revert the change; ` +
            'if it is not, say so here so that someone else picks it up.',
        ]
      : []),
  ];
}

function testLines(tests: TestHealth[]): string[] {
  return tests.map((test) => {
    const error = test.error ? `\n  \`${test.error.replace(/`/g, "'")}\`` : '';
    return `- \`${specFileOfKey(test.key)}\`: ${titleOfKey(test.key)}${error}`;
  });
}

function incidentTitle(incident: IncidentReport): string {
  const specs = [...new Set(incident.tests.map((test) => specName(specFileOfKey(test.key))))];
  const named = specs.slice(0, MAX_TITLE_SPECS).join(', ');
  const more = specs.length > MAX_TITLE_SPECS ? ` and ${specs.length - MAX_TITLE_SPECS} more` : '';
  const count = incident.tests.length === 1 ? '1 test' : `${incident.tests.length} tests`;
  return `E2E: ${count} failing since ${day(incident.failingSince.startedAt)} (${named}${more})`;
}

export function incidentBody(incident: IncidentReport, report: HealthReport): string {
  const { suite, repository } = report.health;
  const newest = report.health.runs[report.health.runs.length - 1];
  return [
    marker('incident', suite, incident.id),
    `The \`${suite}\` run has failed on ${incident.tests.length === 1 ? 'this test' : 'these tests'} since [the run of ${day(incident.failingSince.startedAt)}](${incident.failingSince.runUrl})${
      incident.lastPassed && !incident.addedFailing
        ? `; last passed in [the run of ${day(incident.lastPassed.startedAt)}](${incident.lastPassed.runUrl}).`
        : '.'
    }`,
    '',
    '### Failing tests',
    '',
    ...testLines(incident.tests),
    '',
    ...suspectsSection(incident, repository),
    '',
    '### Reproduce',
    '',
    '```bash',
    ...incident.reproduceCommands,
    '```',
    '',
    `Screenshots and traces of the newest failure are in the artifacts of [the newest run](${newest.runUrl}), kept for 7 days.`,
    '',
    '### What happens next',
    '',
    '- The fix, or a revert, goes in as a normal pull request. Reverting is a fine first move: it gets the suite back while the fix is worked out.',
    '- If the failure is a product bug that cannot be fixed now, park the test with `test.fixme` naming its ticket. Never re-run to get green.',
    '- This issue is updated after every run and closes by itself once every test listed here passes again.',
  ].join('\n');
}

function flakyTitle(test: TestHealth): string {
  return `E2E flaky: ${specName(specFileOfKey(test.key))}: ${titleOfKey(test.key).split(KEY_SEPARATOR).pop()}`;
}

export function flakyBody(test: TestHealth, report: HealthReport): string {
  const { suite } = report.health;
  const { flake } = test;
  const evidence = [
    flake.passedOnRetry > 0
      ? `- failed and then passed on its retry in ${flake.passedOnRetry} of ${flake.runs} runs`
      : undefined,
    flake.sameCommitDisagreements > 0
      ? `- passed and failed on the same commit ${flake.sameCommitDisagreements} time(s)`
      : undefined,
    flake.flips > 0
      ? `- changed between passing and failing ${flake.flips} time(s) in the last ${flake.runs} runs`
      : undefined,
  ].filter((line): line is string => !!line);
  return [
    marker('flaky', suite, test.key),
    `\`${specFileOfKey(test.key)}\`: ${titleOfKey(test.key)}`,
    '',
    `This test gives different results for the same code in the \`${suite}\` run:`,
    '',
    ...evidence,
    ...(test.error ? ['', `Newest error: \`${test.error.replace(/`/g, "'")}\``] : []),
    '',
    '### What happens next',
    '',
    'A flaky test is a defect, in the test or in the product. Find which: run it repeatedly ' +
      `(\`${`npx playwright test --config e2e-tests/playwright.config.ts --project=isolated e2e-tests/tests/${specFileOfKey(test.key)} --repeat-each=20`}\`). ` +
      'If the product is at fault and cannot be fixed now, park the test with `test.fixme` naming its ticket.',
    '',
    'This issue is updated after every run and closes by itself once the test has passed every run in the window without a retry.',
  ].join('\n');
}

function readMarker(body: string): string | undefined {
  return MARKER.exec(body)?.[0];
}

/**
 * The issue changes a report calls for, given the open issues that carry one of this tooling's
 * markers for the same suite.
 */
export function planIssues(report: HealthReport, existing: ExistingIssue[]): IssueAction[] {
  const { suite } = report.health;
  const byMarker = new Map<string, ExistingIssue>();
  existing.forEach((issue) => {
    const found = readMarker(issue.body);
    if (found) byMarker.set(found, issue);
  });
  const wanted = new Set<string>();
  const actions: IssueAction[] = [];
  const want = (wantedMarker: string, title: string, body: string, label: string) => {
    wanted.add(wantedMarker);
    const issue = byMarker.get(wantedMarker);
    if (!issue) actions.push({ kind: 'create', title, body, labels: [label] });
    else if (issue.body !== body) actions.push({ kind: 'update', number: issue.number, body });
  };
  report.incidents.forEach((incident) =>
    want(
      marker('incident', suite, incident.id),
      incidentTitle(incident),
      incidentBody(incident, report),
      INCIDENT_LABEL,
    ),
  );
  report.flaky.forEach((test) =>
    want(marker('flaky', suite, test.key), flakyTitle(test), flakyBody(test, report), FLAKY_LABEL),
  );
  const newest = report.health.runs[report.health.runs.length - 1];
  byMarker.forEach((issue, issueMarker) => {
    // Another suite's issue is not this report's to close
    if (wanted.has(issueMarker) || !issueMarker.includes(` ${suite} `)) return;
    actions.push({
      kind: 'close',
      number: issue.number,
      comment: issueMarker.includes(' flaky ')
        ? `No sign of flakiness left in the last ${report.health.runs.length} runs of \`${suite}\`. Closing.`
        : `Every test listed here passes again as of [the newest run](${newest?.runUrl}), or is parked with a ticket. Closing.`,
    });
  });
  return actions;
}
