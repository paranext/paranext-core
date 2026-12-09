# E2E health

Answers three questions after every nightly end-to-end run, without anyone opening the run:

1. **Which tests are failing, and which change could have broken them?**
2. **Which tests are flaky?**
3. **Which tests are parked, for how long, and under which ticket?**

The nightly run as a whole cannot answer them: one failing test keeps it red, and every test that
breaks afterwards hides behind it. So this tooling follows each test on its own.

## How it works

`.github/workflows/e2e-health.yml` runs when "E2E nightly" completes, in two jobs. **Analyze** runs
the tooling with a token that can only read:

| Step   | Command         | What it does                                                                                                                    |
| ------ | --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Record | `cli.ts record` | Reduces the run's Playwright JSON reports to one small **run record**                                                           |
| Report | `cli.ts report` | Works out each test's state from the history, groups failing tests that broke together, and ranks the changes merged in between |
| Board  | `cli.ts board`  | Writes the board as `README.md`, described below                                                                                |
| Digest | `cli.ts digest` | Writes the short chat summary                                                                                                   |
| Issues | `cli.ts issues` | Plans the issues the report calls for                                                                                           |

**Publish** holds the write access and runs only git, curl and jq: it adds the run record and the
board's `README.md` to the `e2e-health-data` branch and posts the chat summary.

Only a nightly run that tested a commit of the default branch is recorded. Several attempts of one
run count as one run; a test that failed in one attempt and passed in another counts as flaky.

## What the states mean

| State   | Meaning                                                                                                                                                                                                                                            |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| passing | Passed its first attempt in the newest run, and the window shows no sign of flakiness                                                                                                                                                              |
| failing | Failed every attempt of the newest run. A test with signs of flakiness counts as failing only after three failed runs in a row                                                                                                                     |
| flaky   | In the window it passed only on a retry, or passed and failed on the same commit, or changed between passing and failing three times or more                                                                                                       |
| parked  | Marked `test.fixme`, `test.skip` or `test.fail`, so it does not count. `test.fixme` and `test.fail` say the test or the product is broken, and their reason must name a ticket; `test.skip` says the test cannot run here, and needs only a reason |

The window is the newest 14 runs: flakiness is judged on it, and the board draws it. A failure is
traced back through the whole history, so a test broken for longer than the window still names the
run it broke in.

## The board

The board is the `README.md` of the `e2e-health-data` branch, plain Markdown. For the suite it
shows the counts and a strip with one link per run of the window: 🟩 for a run in which nothing
failed, 🟥 and a number for the tests that failed, ❔ for a run in which a machine did not report.
Under it:

- Each group of failing tests: since when, the range of changes between the last passing and the
  first failing commit with a compare link, the five closest suspects and the tests with a mark per
  run. A folded block holds the first line of each test's error and any further suspects.
- The flaky tests, each with the evidence behind it.
- The parked tests, with ticket, reason and how long they have been parked.
- A folded list of every test, by area, with its mark in each run.

Test titles, errors and commit titles are shown in code spans, so they cannot change the layout or
notify anyone.

## How suspects are ranked

For failing tests that broke in the same run, the suspects are the changes on `main` after the
commit of the last run they passed in, up to the commit of the first run they failed in. They rank
by what they touched, using `tests/isolated/subset-sources.json` (the map from each spec to the
source it is about):

| A change that…                                                        | Ranks            |
| --------------------------------------------------------------------- | ---------------- |
| changes the failing spec or a file beside it                          | highest          |
| changes source the spec is about (`main` in the map)                  | high             |
| changes shared e2e support code (fixtures, setup, configuration)      | medium           |
| changes source the spec only passes through (`incidental` in the map) | low              |
| is on a dependency built from a moving branch (`dev-packages.json`)   | low              |
| only shares the range                                                 | listed, unranked |

An issue mentions an author only when the ranking can stand behind it: the only change in the
range, or a change ranked high or highest. A ranking is where to look first, never a verdict.

When the last passing run and the first failing run tested the same commit, nothing was merged in
between: the issue says so and suggests treating the tests as flaky.

## Area owners

An entry in `tests/isolated/subset-sources.json` may name an `owner`: the GitHub login, without the
`@`, of the person who decides who looks at a failure in that area when no change stands out as its
cause.

- The author of a suspect change always comes first. An issue asks the area's owner whenever it
  asks no author, whatever the reason: no change in the range touched the tested code, nothing was
  merged in the range, the range could not be read, or the tests have failed in every run on
  record. A flaky test's issue asks its area's owner.
- An owner is the fallback, not the person who fixes everything in the area.
- A spec or prefix key inside a subset may name its own owner; otherwise it has its subset's.
- **Once one area names an owner, every area must**: `owners.test.ts` then fails for an area
  without one. Until the first owner is recorded, none is required and nobody is asked.

## Issues

The report also plans the GitHub issues it calls for: one for each group of failing tests and one
for each flaky test. The plan is in the Analyze job's summary and in `issue-plan.json` in the run's
`e2e-health` artifact. Carrying it out is not part of this version: no issue is opened, updated or
closed.

To post the digest to a Discord channel, add the channel's webhook address as the secret
`E2E_HEALTH_DISCORD_WEBHOOK`.

## Running it on your machine

Nothing here needs the app. Download the per-test results of a nightly run and point the commands
at them:

```bash
gh run download <run id> --dir reports --pattern 'playwright-results-e2e-nightly-*-results'
HEALTH_REPOSITORY=paranext/paranext-core HEALTH_RUN_ID=<run id> HEALTH_EVENT=schedule \
  HEALTH_BRANCH=main HEALTH_SHA=<commit of the run> HEALTH_STARTED_AT=<ISO start time> \
  npx tsx e2e-tests/health/cli.ts record --reports reports --out history
GITHUB_TOKEN=$(gh auth token) npx tsx e2e-tests/health/cli.ts report --history history --out report.json
npx tsx e2e-tests/health/cli.ts issues --report report.json
npx tsx e2e-tests/health/cli.ts board --report report.json --out board
```

No command changes anything on GitHub. Without `GITHUB_TOKEN`, `issues` plans as if no issue
existed yet.

## What it cannot see

- A run older than the history. A test that failed in every run on record has no range to name.
- A part of the run that failed before its specs started. Its tests are absent from that run; the
  board shows the run with a ❔.
- A night that was never recorded. Only one health run waits behind a running one; when several
  arrive together, GitHub cancels the older waiting ones, so a night can be missing from the
  history. Record it again by starting the workflow by hand with that nightly's run id (the
  `run_id` input) while its results are still kept (90 days).
- Why a test failed. The ranking reads which files a change touched, not what the change did.
