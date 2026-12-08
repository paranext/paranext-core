/**
 * Renders the status board: one self-contained HTML page, and the same content as Markdown for a
 * repository README. Both are static, so they can be served from anywhere that can gate a file.
 */
import { type TestHealth } from './analyse';
import { type HealthReport, type IncidentReport } from './report';
import { type Outcome, specFileOfKey, titleOfKey } from './run-record';
import { type SuspectReason } from './suspects';

/** The newest result of one workflow on a repository's default branch. */
export interface WorkflowStatus {
  name: string;
  /** GitHub's conclusion: `success`, `failure`, `cancelled`, ...; undefined while running. */
  conclusion?: string;
  url: string;
  /** ISO time of the run. */
  ranAt: string;
}

/** One repository's row on the board. */
export interface RepositoryStatus {
  /** `owner/name`. */
  repository: string;
  isPrivate: boolean;
  workflows: WorkflowStatus[];
  /** What automated tests its CI runs, in a few words; filled in by hand in `repositories.json`. */
  tests?: string;
  /** Line coverage of its unit tests in percent, when its CI publishes one. */
  coveragePercent?: number;
}

export interface BoardData {
  generatedAt: string;
  suites: HealthReport[];
  repositories: RepositoryStatus[];
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const day = (iso: string) => iso.slice(0, 10);
const shortSha = (sha: string) => sha.slice(0, 7);
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const daysBetween = (fromIso: string, toIso: string) =>
  Math.max(0, Math.round((Date.parse(toIso) - Date.parse(fromIso)) / MS_PER_DAY));

const OUTCOME_LABEL: Record<Outcome, string> = {
  passed: 'passed',
  flaky: 'passed on retry',
  failed: 'failed',
  parked: 'parked',
  notRun: 'not run',
};

const REASON_SHORT: Record<SuspectReason, string> = {
  onlyChange: 'only change in range',
  changedTheSpec: 'changes the spec',
  changedTestedCode: 'changes tested code',
  changedTestSupport: 'changes e2e support code',
  changedDrivenCode: 'changes code the spec passes through',
  unpinnedDependency: 'moving dependency',
  inRange: 'in range',
};

/** A row of cells, one per run of the window: the test's outcome in each. */
function outcomeCells(test: TestHealth, report: HealthReport): string {
  return test.outcomes
    .map((outcome, index) => {
      const run = report.health.runs[index];
      const label = `${day(run.startedAt)} ${shortSha(run.sha)}: ${outcome ? OUTCOME_LABEL[outcome] : 'no result'}`;
      return `<a class="cell ${outcome ?? 'none'}" href="${escapeHtml(run.runUrl)}" title="${escapeHtml(label)}"><span class="sr">${escapeHtml(label)}</span></a>`;
    })
    .join('');
}

function testName(test: TestHealth): string {
  return `<span class="spec">${escapeHtml(specFileOfKey(test.key))}</span> ${escapeHtml(titleOfKey(test.key))}`;
}

function runStrip(report: HealthReport): string {
  const cells = report.health.runs.map((run, index) => {
    const outcomes = report.health.tests.map((test) => test.outcomes[index]);
    const failed = outcomes.filter((outcome) => outcome === 'failed').length;
    const flaky = outcomes.filter((outcome) => outcome === 'flaky').length;
    let state = 'passed';
    if (failed > 0) state = 'failed';
    else if (flaky > 0) state = 'flaky';
    else if (!run.complete) state = 'none';
    const missing = run.shardsMissing > 0 ? `, ${run.shardsMissing} part(s) did not report` : '';
    const label = `${day(run.startedAt)} ${shortSha(run.sha)}: ${failed} failed, ${flaky} passed on retry${missing}`;
    let mark = '✓';
    if (failed > 0) mark = String(failed);
    else if (flaky > 0) mark = `${flaky}~`;
    // A run with parts missing proves nothing by having no failures
    else if (!run.complete) mark = '?';
    return `<a class="run ${state}" href="${escapeHtml(run.runUrl)}" title="${escapeHtml(label)}"><b>${mark}</b><span>${escapeHtml(day(run.startedAt).slice(5))}</span></a>`;
  });
  return `<div class="runs" role="list" aria-label="Runs, oldest first">${cells.join('')}</div>`;
}

function incidentCard(incident: IncidentReport, report: HealthReport): string {
  const age = daysBetween(incident.failingSince.startedAt, report.generatedAt);
  const suspects = incident.suspects.slice(0, 5).map((suspect) => {
    const { change } = suspect;
    const home = change.repository ?? report.health.repository;
    const href = change.pullRequest
      ? `https://github.com/${home}/pull/${change.pullRequest}`
      : `https://github.com/${home}/commit/${change.sha}`;
    const id = change.pullRequest ? `#${change.pullRequest}` : shortSha(change.sha);
    const who = change.authorLogin ?? change.authorName ?? 'unknown';
    const strength = suspect.score >= 4 || incident.confidence === 'single' ? 'strong' : 'weak';
    return `<li class="${strength}"><a href="${escapeHtml(href)}">${escapeHtml(change.repository ? `${home} ${id}` : id)}</a> ${escapeHtml(change.title.replace(/\s*\(#\d+\)\s*$/, ''))} <span class="who">${escapeHtml(who)}</span> <span class="why">${escapeHtml(suspect.reasons.map((reason) => REASON_SHORT[reason]).join(', '))}</span></li>`;
  });
  const more =
    incident.suspects.length > 5
      ? `<li class="weak">and ${incident.suspects.length - 5} more in range</li>`
      : '';
  let suspectBlock: string;
  if (!incident.lastPassed) {
    suspectBlock =
      '<p class="note">Failing in every run on record: no range of changes to name.</p>';
  } else if (incident.suspects.length === 0) {
    suspectBlock =
      '<p class="note">Same commit passed in the run before: nothing was merged in between. Likely flaky.</p>';
  } else {
    suspectBlock = `<ul class="suspects">${suspects.join('')}${more}</ul>`;
  }
  const tests = incident.tests
    .map(
      (test) =>
        `<li><div class="name">${testName(test)}</div><div class="cells">${outcomeCells(test, report)}</div>${test.error ? `<code class="error">${escapeHtml(test.error)}</code>` : ''}</li>`,
    )
    .join('');
  return `<article class="incident">
  <header>
    <span class="pill failed">${incident.tests.length} failing</span>
    <h3>since ${escapeHtml(day(incident.failingSince.startedAt))} <small>${age} day${age === 1 ? '' : 's'}</small></h3>
    ${incident.compareUrl ? `<a class="range" href="${escapeHtml(incident.compareUrl)}">${escapeHtml(shortSha(incident.lastPassed?.sha ?? ''))}...${escapeHtml(shortSha(incident.failingSince.sha))}</a>` : ''}
  </header>
  <h4>${incident.addedFailing ? 'Added already failing. Changes in range' : 'Suspects'}</h4>
  ${suspectBlock}
  <details${incident.tests.length <= 4 ? ' open' : ''}><summary>${incident.tests.length} test${incident.tests.length === 1 ? '' : 's'}</summary><ul class="tests">${tests}</ul></details>
</article>`;
}

function flakyRows(report: HealthReport): string {
  return report.flaky
    .map((test) => {
      const { flake } = test;
      const evidence = [
        flake.passedOnRetry ? `${flake.passedOnRetry}× passed on retry` : '',
        flake.sameCommitDisagreements
          ? `${flake.sameCommitDisagreements}× differed on one commit`
          : '',
        flake.flips ? `${flake.flips} flips` : '',
      ]
        .filter(Boolean)
        .join(', ');
      return `<tr><td class="name">${testName(test)}</td><td><div class="cells">${outcomeCells(test, report)}</div></td><td>${escapeHtml(evidence)} in ${flake.runs} runs</td></tr>`;
    })
    .join('');
}

/** Days after which a parked test is called out: parking is meant to be short. */
export const PARKED_TOO_LONG_DAYS = 14;

/**
 * Whether a parked test breaks the rule that parking names a ticket. `test.fixme` and `test.fail`
 * say "this is broken", which is a ticket's business; `test.skip` says "this cannot run here" (no
 * registration on the runner, a feature switched off), which needs a reason but no ticket.
 */
export const needsTicket = (test: TestHealth) =>
  !!test.parking && test.parking.kind !== 'skip' && !test.parking.ticket;

function parkedRows(report: HealthReport): string {
  return report.parked
    .map((test) => {
      const { parking } = test;
      const age = parking ? daysBetween(parking.since.startedAt, report.generatedAt) : 0;
      let ticket = '<span class="note">not needed</span>';
      if (parking?.ticket)
        ticket = `<a href="https://paratextstudio.atlassian.net/browse/${escapeHtml(parking.ticket)}">${escapeHtml(parking.ticket)}</a>`;
      else if (needsTicket(test)) ticket = '<span class="pill failed">no ticket</span>';
      // The window bounds what "since" can say: a test parked before it shows the window's start
      const sinceWindowStart = parking?.since.runId === report.health.runs[0]?.runId;
      return `<tr><td class="name">${testName(test)}</td><td>${ticket}</td><td>${escapeHtml(parking?.kind ?? '')}</td><td class="${age >= PARKED_TOO_LONG_DAYS ? 'late' : ''}">${sinceWindowStart ? '≥ ' : ''}${age} d</td><td>${escapeHtml(parking?.reason ?? '')}</td></tr>`;
    })
    .join('');
}

function gridSection(report: HealthReport): string {
  const bySpec = new Map<string, TestHealth[]>();
  report.health.tests.forEach((test) => {
    const directory = specFileOfKey(test.key).split('/').slice(0, 2).join('/');
    bySpec.set(directory, [...(bySpec.get(directory) ?? []), test]);
  });
  const groups = [...bySpec.entries()].map(([directory, tests]) => {
    const bad = tests.filter((test) => test.state === 'failing' || test.state === 'flaky').length;
    const rows = tests
      .map(
        (test) =>
          `<li><div class="name">${testName(test)}</div><div class="cells">${outcomeCells(test, report)}</div></li>`,
      )
      .join('');
    return `<details><summary><span class="spec">${escapeHtml(directory)}</span> ${tests.length} tests${bad ? ` <span class="pill failed">${bad}</span>` : ''}</summary><ul class="tests">${rows}</ul></details>`;
  });
  return groups.join('');
}

function suiteSection(report: HealthReport): string {
  const { totals } = report;
  const total = totals.passing + totals.failing + totals.flaky + totals.parked;
  const tile = (count: number, label: string, state: string) =>
    `<div class="tile ${count > 0 ? state : ''}"><b>${count}</b><span>${label}</span></div>`;
  return `<section>
  <h2>${escapeHtml(report.health.suite)} <small>${escapeHtml(report.health.repository)}, ${total} tests, last ${report.health.runs.length} runs</small></h2>
  <div class="tiles">
    ${tile(totals.passing, 'passing', 'passed')}
    ${tile(totals.failing, 'failing', 'failed')}
    ${tile(totals.flaky, 'flaky', 'flaky')}
    ${tile(totals.parked, 'parked', 'parked')}
  </div>
  ${runStrip(report)}
  <h3>Failing${report.incidents.length ? ` <small>${report.incidents.length} group${report.incidents.length === 1 ? '' : 's'}, by when they broke</small>` : ''}</h3>
  ${report.incidents.length ? report.incidents.map((incident) => incidentCard(incident, report)).join('') : '<p class="note">Nothing is failing.</p>'}
  <h3>Flaky</h3>
  ${report.flaky.length ? `<div class="scroll"><table><thead><tr><th>Test</th><th>Last ${report.health.runs.length} runs</th><th>Evidence</th></tr></thead><tbody>${flakyRows(report)}</tbody></table></div>` : '<p class="note">No test shows signs of flakiness.</p>'}
  <h3>Parked <small>tests switched off with test.fixme, test.skip or test.fail</small></h3>
  ${report.parked.length ? `<div class="scroll"><table><thead><tr><th>Test</th><th>Ticket</th><th>How</th><th>Parked</th><th>Reason given</th></tr></thead><tbody>${parkedRows(report)}</tbody></table></div>` : '<p class="note">No test is parked.</p>'}
  <h3>Every test</h3>
  ${gridSection(report)}
</section>`;
}

function repositoriesSection(repositories: RepositoryStatus[]): string {
  if (repositories.length === 0) return '';
  const rows = repositories
    .map((repository) => {
      const workflows = repository.workflows.length
        ? repository.workflows
            .map(
              (workflow) =>
                `<a class="pill ${workflow.conclusion === 'success' ? 'passed' : ''}${workflow.conclusion === 'failure' ? 'failed' : ''}" href="${escapeHtml(workflow.url)}" title="${escapeHtml(`${workflow.conclusion ?? 'running'}, ${day(workflow.ranAt)}`)}">${escapeHtml(workflow.name)}</a>`,
            )
            .join(' ')
        : '<span class="note">no workflows</span>';
      const coverage =
        repository.coveragePercent === undefined
          ? '<span class="note">not measured</span>'
          : `${repository.coveragePercent.toFixed(0)}%`;
      return `<tr><td><a href="https://github.com/${escapeHtml(repository.repository)}">${escapeHtml(repository.repository.split('/')[1])}</a>${repository.isPrivate ? ' <span class="pill">private</span>' : ''}</td><td>${workflows}</td><td>${escapeHtml(repository.tests ?? '')}</td><td>${coverage}</td></tr>`;
    })
    .join('');
  return `<section><h2>Repositories <small>newest run of each workflow on the default branch</small></h2><div class="scroll"><table><thead><tr><th>Repository</th><th>Workflows</th><th>Automated tests</th><th>Unit coverage</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

const STYLE = `
:root{--bg:#f6f7f5;--panel:#fff;--ink:#1c2420;--muted:#5d6963;--line:#dfe3df;--accent:#1f5f4a;
--ok:#2f8f5b;--ok-bg:#dff1e6;--bad:#c23b32;--bad-bg:#fbe1de;--warn:#b7791f;--warn-bg:#fbefd2;--off:#8b95a1;--off-bg:#e7eaee;
--font:"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"IBM Plex Mono",ui-monospace,Consolas,monospace}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){color-scheme:dark;--bg:#121614;--panel:#1a201d;--ink:#e6ebe7;--muted:#98a39d;--line:#2c3530;--accent:#7fd1b0;
--ok:#5cc38a;--ok-bg:#173524;--bad:#f0776d;--bad-bg:#43201d;--warn:#e3b45a;--warn-bg:#3d3015;--off:#8491a0;--off-bg:#262d35}}
:root[data-theme="dark"]{color-scheme:dark;--bg:#121614;--panel:#1a201d;--ink:#e6ebe7;--muted:#98a39d;--line:#2c3530;--accent:#7fd1b0;
--ok:#5cc38a;--ok-bg:#173524;--bad:#f0776d;--bad-bg:#43201d;--warn:#e3b45a;--warn-bg:#3d3015;--off:#8491a0;--off-bg:#262d35}
*{box-sizing:border-box}html,body{margin:0}
body{background:var(--bg);color:var(--ink);font:15px/1.45 var(--font);padding:24px 16px 64px}
main{max-width:1120px;margin:0 auto;display:flex;flex-direction:column;gap:32px}
h1{font-size:26px;margin:0;letter-spacing:-.01em}h2{font-size:20px;margin:0 0 12px}h3{font-size:16px;margin:24px 0 8px}h4{font-size:13px;margin:12px 0 4px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
small{font-weight:400;color:var(--muted);font-size:13px}a{color:var(--accent)}a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.stamp{color:var(--muted);margin:4px 0 0}
section{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:20px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:12px}
.tile{border:1px solid var(--line);border-radius:8px;padding:12px 14px;display:flex;flex-direction:column}
.tile b{font-size:28px;font-variant-numeric:tabular-nums;line-height:1.1}.tile span{color:var(--muted);font-size:13px}
.tile.failed{background:var(--bad-bg);border-color:var(--bad)}.tile.failed b{color:var(--bad)}
.tile.flaky{background:var(--warn-bg);border-color:var(--warn)}.tile.flaky b{color:var(--warn)}
.tile.passed b{color:var(--ok)}
.runs{display:flex;gap:4px;margin-top:16px;overflow-x:auto;padding-bottom:4px}
.run{flex:1 0 44px;text-decoration:none;border-radius:6px;padding:6px 2px;text-align:center;display:flex;flex-direction:column;background:var(--off-bg);color:var(--ink)}
.run b{font-variant-numeric:tabular-nums}.run span{font-size:11px;color:var(--muted)}
.run.failed{background:var(--bad-bg)}.run.failed b{color:var(--bad)}.run.flaky{background:var(--warn-bg)}.run.passed{background:var(--ok-bg)}.run.passed b{color:var(--ok)}
.pill{display:inline-block;border-radius:999px;padding:1px 9px;font-size:12px;font-weight:600;background:var(--off-bg);color:var(--ink);text-decoration:none;white-space:nowrap}
.pill.failed{background:var(--bad-bg);color:var(--bad)}.pill.passed{background:var(--ok-bg);color:var(--ok)}
.incident{border:1px solid var(--line);border-left:4px solid var(--bad);border-radius:8px;padding:12px 16px;margin-bottom:12px}
.incident header{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.incident h3{margin:0}
.range{font-family:var(--mono);font-size:12px;margin-left:auto}
.suspects{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.suspects li{padding-left:10px;border-left:3px solid var(--line)}.suspects li.strong{border-left-color:var(--bad)}
.who{font-family:var(--mono);font-size:12px;background:var(--off-bg);border-radius:4px;padding:0 5px}.why{color:var(--muted);font-size:13px}
.tests{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}
.tests li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center}
.name{min-width:0;overflow-wrap:anywhere}.spec{font-family:var(--mono);font-size:12px;color:var(--muted)}
.error{grid-column:1/-1;font-family:var(--mono);font-size:12px;color:var(--bad);overflow-wrap:anywhere}
.cells{display:flex;gap:2px}.cell{width:12px;height:18px;border-radius:2px;background:var(--off-bg);display:block}
.cell.passed{background:var(--ok)}.cell.failed{background:var(--bad)}.cell.flaky{background:var(--warn)}.cell.parked{background:var(--off)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 10px 6px 0;border-bottom:1px solid var(--line);vertical-align:top}
th{font-size:12px;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.04em}td.late{color:var(--bad);font-weight:600}
.note{color:var(--muted);margin:4px 0}details{margin-top:8px}summary{cursor:pointer}
.legend{display:flex;gap:14px;flex-wrap:wrap;color:var(--muted);font-size:13px}.legend span{display:inline-flex;gap:5px;align-items:center}
@media (max-width:560px){.tests li{grid-template-columns:1fr}.range{margin-left:0}}
`;

/** The whole board as one HTML document. */
export function renderBoardHtml(data: BoardData): string {
  const legend = (['passed', 'flaky', 'failed', 'parked'] as const)
    .map((outcome) => `<span><i class="cell ${outcome}"></i>${OUTCOME_LABEL[outcome]}</span>`)
    .join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Test health board</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;600;700&display=swap">
<style>${STYLE}</style>
</head>
<body>
<main>
<header>
  <h1>Test health</h1>
  <p class="stamp">Built ${escapeHtml(data.generatedAt.replace('T', ' ').slice(0, 16))} UTC from the newest CI runs. Each small cell is one run, oldest on the left; it links to the run.</p>
  <div class="legend">${legend}<span><i class="cell"></i>no result</span></div>
</header>
${data.suites.map(suiteSection).join('\n')}
${repositoriesSection(data.repositories)}
</main>
</body>
</html>
`;
}

const OUTCOME_MARK: Record<Outcome | 'none', string> = {
  passed: '🟩',
  flaky: '🟨',
  failed: '🟥',
  parked: '⬜',
  notRun: '▫️',
  none: '▫️',
};

const cellText = (text: string) => text.replace(/\|/g, '\\|');

/** The board as Markdown, for the README of a repository that serves as the board. */
export function renderBoardMarkdown(data: BoardData): string {
  const lines: string[] = [
    '# Test health',
    '',
    `Built ${data.generatedAt.replace('T', ' ').slice(0, 16)} UTC from the newest CI runs. 🟩 passed, 🟨 passed on retry, 🟥 failed, ⬜ parked, ▫️ no result; oldest run on the left.`,
  ];
  data.suites.forEach((report) => {
    const { totals } = report;
    const marks = (test: TestHealth) =>
      test.outcomes.map((outcome) => OUTCOME_MARK[outcome ?? 'none']).join('');
    lines.push(
      '',
      `## ${report.health.suite} (${report.health.repository})`,
      '',
      `**${totals.passing}** passing, **${totals.failing}** failing, **${totals.flaky}** flaky, **${totals.parked}** parked, over the last ${report.health.runs.length} runs.`,
    );
    report.incidents.forEach((incident) => {
      lines.push(
        '',
        `### ${incident.tests.length} failing since ${day(incident.failingSince.startedAt)}`,
        '',
      );
      if (incident.suspects.length > 0) {
        lines.push('| Suspect | Author | Why |', '| --- | --- | --- |');
        incident.suspects.slice(0, 5).forEach((suspect) => {
          const { change } = suspect;
          const home = change.repository ?? report.health.repository;
          const id = change.pullRequest ? `${home}#${change.pullRequest}` : shortSha(change.sha);
          lines.push(
            `| ${id} ${cellText(change.title)} | ${change.authorLogin ?? change.authorName ?? ''} | ${suspect.reasons.map((reason) => REASON_SHORT[reason]).join(', ')} |`,
          );
        });
        lines.push('');
      }
      incident.tests.forEach((test) =>
        lines.push(`- ${marks(test)} \`${specFileOfKey(test.key)}\` ${titleOfKey(test.key)}`),
      );
    });
    if (report.flaky.length > 0) {
      lines.push('', '### Flaky', '');
      report.flaky.forEach((test) =>
        lines.push(`- ${marks(test)} \`${specFileOfKey(test.key)}\` ${titleOfKey(test.key)}`),
      );
    }
    if (report.parked.length > 0) {
      lines.push('', '### Parked', '', '| Test | Ticket | Parked for |', '| --- | --- | --- |');
      report.parked.forEach((test) =>
        lines.push(
          `| \`${specFileOfKey(test.key)}\` ${cellText(titleOfKey(test.key))} | ${test.parking?.ticket ?? (needsTicket(test) ? '**no ticket**' : 'not needed')} | ${test.parking ? daysBetween(test.parking.since.startedAt, report.generatedAt) : 0} d |`,
        ),
      );
    }
  });
  if (data.repositories.length > 0) {
    lines.push(
      '',
      '## Repositories',
      '',
      '| Repository | Workflows | Automated tests |',
      '| --- | --- | --- |',
    );
    data.repositories.forEach((repository) => {
      const workflows = repository.workflows
        .map((workflow) => {
          let mark = '▫️';
          if (workflow.conclusion === 'success') mark = '🟩';
          else if (workflow.conclusion === 'failure') mark = '🟥';
          return `${mark} [${cellText(workflow.name)}](${workflow.url})`;
        })
        .join(' ');
      lines.push(
        `| ${repository.repository.split('/')[1]} | ${workflows || 'none'} | ${cellText(repository.tests ?? '')} |`,
      );
    });
  }
  return `${lines.join('\n')}\n`;
}
