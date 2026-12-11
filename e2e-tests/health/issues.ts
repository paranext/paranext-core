/**
 * Decides which GitHub issues a health report calls for: one per incident, one per flaky test. The
 * plan is plain data; `cli.ts` prints it and the workflow carries it out.
 *
 * An issue is found again through a hidden marker in its body, never through its title, so a title
 * can be edited by hand and a second run never files a duplicate.
 */
import { isolatedCommand } from '../core-specs';
import { type TestHealth } from './analyze';
import { cellCode, code, day, shortSha, specName } from './format';
import { type HealthReport, type IncidentReport } from './report';
import { KEY_SEPARATOR, specFileOfKey, titleOfKey } from './run-record';
import { type Suspect, type SuspectReason, isCloseSuspect } from './suspects';

/** An issue that carries one of this tooling's labels, as far as planning needs it. */
export interface ExistingIssue {
  number: number;
  body: string;
  state: 'open' | 'closed';
  /** GitHub's reason for a closed issue: `completed`, `not_planned`, ... */
  stateReason?: string;
}

export type IssueAction =
  | { kind: 'create'; title: string; body: string; labels: string[] }
  | { kind: 'update'; number: number; body: string }
  | { kind: 'close'; number: number; comment: string };

export const INCIDENT_LABEL = 'e2e-failing';
export const FLAKY_LABEL = 'e2e-flaky';

const MARKER = /<!-- e2e-health (incident|flaky) ([^\n]+?) -->/;
const MARKER_END = ' -->';
/**
 * The hidden line an issue is found again by. The id is percent-encoded: a flaky test's id is its
 * key, and a title holding `-->` would otherwise end the comment early and lose the issue.
 */
const marker = (kind: 'incident' | 'flaky', suite: string, id: string) =>
  `<!-- e2e-health ${kind} ${suite} ${encodeURIComponent(id)}${MARKER_END}`;

/** Closes every issue body: the text is replaced after each run, so a note typed into it is lost. */
const REWRITTEN_NOTE = 'This text is rewritten after every run: add notes as comments, not here.';

const MAX_MENTIONS = 3;
const MAX_TITLE_SPECS = 2;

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
    return withLogin.filter(isCloseSuspect).slice(0, MAX_MENTIONS);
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
  const author = change.authorLogin ?? change.authorName;
  const reasons = suspect.reasons.map((reason) => REASON_TEXT[reason]).join('; ');
  const evidence =
    suspect.evidenceFiles.length > 0 ? ` (${suspect.evidenceFiles.map(cellCode).join(', ')})` : '';
  return `| ${changeLink(suspect, repository)} | ${cellCode(change.title)} | ${author ? cellCode(author) : 'unknown'} | ${reasons}${evidence} |`;
}

function suspectsSection(incident: IncidentReport, repository: string): string[] {
  const heading = ['### Where to look', ''];
  if (!incident.lastPassed) {
    return [
      ...heading,
      'These tests have failed in every run on record, so there is no range of changes to name. Whoever knows the area best is the right person to pick this up.',
    ];
  }
  const range = incident.compareUrl
    ? `[${shortSha(incident.lastPassed.sha)}...${shortSha(incident.failingSince.sha)}](${incident.compareUrl})`
    : code(shortSha(incident.failingSince.sha));
  if (incident.rangeError) {
    return [
      ...heading,
      `The changes merged between the last passing run and the first failing one (${range}) could not be read, so no suspect is named: ${code(incident.rangeError)}`,
    ];
  }
  if (incident.suspects.length === 0) {
    return [
      ...heading,
      `The last passing run and the first failing run tested the same commit (${range}), and no dependency built from a moving branch changed between them. Nothing was merged in between, so treat these tests as flaky until shown otherwise.`,
    ];
  }
  const lead: Record<IncidentReport['confidence'], string> = {
    single: `One change was merged between the last passing run and the first failing one (${range}), so it is the place to start.`,
    ranked: `${incident.suspects.length} changes were merged between the last passing run and the first failing one (${range}). Those listed first touch what the failing tests are about.`,
    unranked: `${incident.suspects.length} changes were merged between the last passing run and the first failing one (${range}). None stands out, so nobody can be asked by name and someone has to look before it has an author.`,
    none: `No change to this repository was merged between the last passing run and the first failing one (${range}); only the dependency changes below.`,
  };
  const mentions = mentionable(incident).map((suspect) => `@${suspect.change.authorLogin}`);
  return [
    ...heading,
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
          `${mentions.join(' ')}: could you take a look? If it is yours, please fix it; if it is not, say so here so that someone else picks it up.`,
        ]
      : []),
  ];
}

/**
 * The fallback when the ranking stands behind no author: the owners of the failing tests' areas are
 * asked to decide who looks. Never both: an author who was asked comes first.
 */
function ownerAsk(incident: IncidentReport): string[] {
  if (mentionable(incident).length > 0 || incident.areaOwners.length === 0) return [];
  const owners = incident.areaOwners.map((owner) => `@${owner}`).join(' ');
  return [
    '',
    `${owners}: no change stands out as the cause, so this comes to you as owner of the area. Could you decide who looks?`,
  ];
}

function testLines(tests: TestHealth[]): string[] {
  return tests.map((test) => {
    const error = test.error ? `\n  ${code(test.error)}` : '';
    return `- ${code(specFileOfKey(test.key))}: ${code(titleOfKey(test.key))}${error}`;
  });
}

function incidentTitle(incident: IncidentReport): string {
  const specs = [...new Set(incident.tests.map((test) => specName(specFileOfKey(test.key))))];
  const named = specs.slice(0, MAX_TITLE_SPECS).join(', ');
  const more = specs.length > MAX_TITLE_SPECS ? ` and ${specs.length - MAX_TITLE_SPECS} more` : '';
  const count = incident.tests.length === 1 ? '1 test' : `${incident.tests.length} tests`;
  return `E2E: ${count} failing since ${day(incident.failingSince.startedAt)} (${named}${more})`;
}

/** Where a group's newest traces are: the newest run in which any of its tests failed. */
function newestFailureOf(tests: TestHealth[]) {
  return tests
    .flatMap((test) => (test.newestFailure ? [test.newestFailure] : []))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
}

export function incidentBody(incident: IncidentReport, report: HealthReport): string {
  const { suite, repository } = report.health;
  const newestFailure = newestFailureOf(incident.tests);
  return [
    marker('incident', suite, incident.id),
    `The \`${suite}\` run has failed on ${incident.tests.length === 1 ? 'this test' : 'these tests'} since [the run of ${day(incident.failingSince.startedAt)}](${incident.failingSince.runUrl})${
      incident.lastPassed && !incident.addedFailing
        ? `; ${incident.tests.length === 1 ? 'it was' : 'they were'} not failing in [the run of ${day(incident.lastPassed.startedAt)}](${incident.lastPassed.runUrl}).`
        : '.'
    }`,
    '',
    '### Failing tests',
    '',
    ...testLines(incident.tests),
    '',
    ...suspectsSection(incident, repository),
    ...ownerAsk(incident),
    '',
    '### Reproduce',
    '',
    '```bash',
    ...incident.reproduceCommands,
    '```',
    ...(newestFailure
      ? [
          '',
          `Screenshots and traces of the newest failure are in the artifacts of [the run of ${day(newestFailure.startedAt)}](${newestFailure.runUrl}), kept for 7 days.`,
        ]
      : []),
    '',
    '### What happens next',
    '',
    '- The fix goes in as a normal pull request. If fixing is not possible or feasible, change or revert what broke the test.',
    '- As a last resort, switch the test off with `test.fixme` and create a Jira ticket to get it fixed; name the ticket in the call. Never re-run to get green.',
    '- This issue is updated after every run and closes by itself once no test listed here is failing. Closing it by hand is respected: it is not opened again.',
    '',
    REWRITTEN_NOTE,
  ].join('\n');
}

function flakyTitle(test: TestHealth): string {
  return `E2E flaky: ${specName(specFileOfKey(test.key))}: ${titleOfKey(test.key).split(KEY_SEPARATOR).pop()}`;
}

export function flakyBody(test: TestHealth, report: HealthReport): string {
  const { suite } = report.health;
  const { flake } = test;
  const owner = report.flakyOwners[test.key];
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
    `${code(specFileOfKey(test.key))}: ${code(titleOfKey(test.key))}`,
    '',
    `This test gives different results for the same code in the \`${suite}\` run:`,
    '',
    ...evidence,
    ...(test.error ? ['', `Newest error: ${code(test.error)}`] : []),
    ...(owner
      ? ['', `@${owner}: this comes to you as owner of the area. Could you decide who looks?`]
      : []),
    ...(test.newestFailure
      ? [
          '',
          `Its newest failure is in [the run of ${day(test.newestFailure.startedAt)}](${test.newestFailure.runUrl}); the artifacts are kept for 7 days.`,
        ]
      : []),
    '',
    '### What happens next',
    '',
    `A flaky test is a defect, in the test or in the product. Find which: run it repeatedly (${code(`${isolatedCommand(`e2e-tests/tests/${specFileOfKey(test.key)}`)} -- --repeat-each=20`)}). As a last resort, switch the test off with \`test.fixme\` and create a Jira ticket to get it fixed; name the ticket in the call.`,
    '',
    'This issue is updated after every run and closes by itself once the recent runs no longer show the test misbehaving: it has not passed only on a retry, has not passed and failed on the same commit, and has not flipped between passing and failing three or more times. Closed by hand as "not planned", it is not opened again.',
    '',
    REWRITTEN_NOTE,
  ].join('\n');
}

const readMarker = (body: string) => MARKER.exec(body)?.[0];

/** Why an issue whose subject is no longer in the report is being closed. */
function closingComment(issueMarker: string, report: HealthReport): string {
  const { suite, runs } = report.health;
  const flakyPrefix = marker('flaky', suite, '').slice(0, -MARKER_END.length);
  if (!issueMarker.startsWith(flakyPrefix)) {
    return `No test listed here is failing in \`${suite}\` any more: each one passes, is parked with a reason, or is tracked as flaky in an issue of its own. Closing.`;
  }
  const encodedKey = issueMarker.slice(flakyPrefix.length, -MARKER_END.length);
  let key = encodedKey;
  try {
    key = decodeURIComponent(encodedKey);
  } catch {
    // A marker someone edited by hand: it names no test, and must not stop the other issues
  }
  const test = report.health.tests.find((candidate) => candidate.key === key);
  if (test?.state === 'failing') {
    return `This test now fails in every run, so it is no longer tracked as flaky: it is listed in the issue for the tests failing since ${test.failingSince ? day(test.failingSince.startedAt) : 'then'}. Closing.`;
  }
  if (test?.state === 'parked') return 'This test is parked now. Closing.';
  if (!test) return `This test is no longer part of \`${suite}\`. Closing.`;
  return `No sign of flakiness left in the last ${runs.length} runs of \`${suite}\`. Closing.`;
}

/**
 * The issue changes a report calls for.
 *
 * @param existing Every issue, open or closed, that carries one of this tooling's labels. A closed
 *   incident issue is never opened again (its id names one unbroken series of failures, so only a
 *   person can have closed it while the series runs on); a flaky test's issue is, unless a person
 *   closed it as "not planned".
 */
export function planIssues(report: HealthReport, existing: ExistingIssue[]): IssueAction[] {
  const { suite } = report.health;
  const openByMarker = new Map<string, ExistingIssue>();
  const settledMarkers = new Set<string>();
  existing.forEach((issue) => {
    const found = readMarker(issue.body);
    if (!found) return;
    if (issue.state === 'open') openByMarker.set(found, issue);
    else if (found.includes(' incident ') || issue.stateReason === 'not_planned')
      settledMarkers.add(found);
  });
  const wanted = new Set<string>();
  const actions: IssueAction[] = [];
  const want = (wantedMarker: string, title: string, body: string, label: string) => {
    wanted.add(wantedMarker);
    const issue = openByMarker.get(wantedMarker);
    if (issue) {
      if (issue.body !== body) actions.push({ kind: 'update', number: issue.number, body });
    } else if (!settledMarkers.has(wantedMarker)) {
      actions.push({ kind: 'create', title, body, labels: [label] });
    }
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
  openByMarker.forEach((issue, issueMarker) => {
    // Another suite's issue is not this report's to close
    if (wanted.has(issueMarker) || !issueMarker.includes(` ${suite} `)) return;
    actions.push({
      kind: 'close',
      number: issue.number,
      comment: closingComment(issueMarker, report),
    });
  });
  return actions;
}
