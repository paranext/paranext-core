# E2E health

Answers three questions after every nightly end-to-end run, without anyone opening the run:

1. **Which tests are failing, and which change could have broken them?**
2. **Which tests are flaky?**
3. **Which tests are parked, for how long, and under which ticket?**

The nightly run as a whole cannot answer them: one failing test keeps it red, and every test that
breaks afterwards hides behind it. So this tooling follows each test on its own.

## How it works

`.github/workflows/e2e-health.yml` runs when "E2E nightly" completes:

| Step   | Command         | What it does                                                                                                                    |
| ------ | --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Record | `cli.ts record` | Reduces the run's Playwright JSON reports to one small **run record** and adds it to the history                                |
| Report | `cli.ts report` | Works out each test's state from the history, groups failing tests that broke together, and ranks the changes merged in between |
| Board  | `cli.ts board`  | Writes the board as `index.html` and `README.md`                                                                                |
| Digest | `cli.ts digest` | Writes the short chat summary                                                                                                   |
| Issues | `cli.ts issues` | Prints the issues the report calls for; opens, updates and closes them with `--apply`                                           |

The history and the board live on the `e2e-health-data` branch.

## What the states mean

| State   | Meaning                                                                                                                                                                                                                                            |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| passing | Passed its first attempt in the newest run, and the window shows no sign of flakiness                                                                                                                                                              |
| failing | Failed every attempt of the newest run. A test with signs of flakiness counts as failing only after three failed runs in a row                                                                                                                     |
| flaky   | In the window it passed only on a retry, or passed and failed on the same commit, or changed between passing and failing three times or more                                                                                                       |
| parked  | Marked `test.fixme`, `test.skip` or `test.fail`, so it does not count. `test.fixme` and `test.fail` say the test or the product is broken, and their reason must name a ticket; `test.skip` says the test cannot run here, and needs only a reason |

The window is the newest 14 runs.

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
between: the report says so and treats the tests as flaky.

## Switching the issues on

The workflow prints the issue plan to its job summary. To have it open, update and close issues,
set the repository variable `E2E_HEALTH_APPLY` to `true`. An issue is found again by a hidden
marker in its body, so its title can be edited and a second run never files a duplicate. Issues
carry the label `e2e-failing` or `e2e-flaky`; create both labels first.

To post the digest to a Discord channel, add the channel's webhook address as the secret
`E2E_HEALTH_DISCORD_WEBHOOK`.

## Running it on your machine

Nothing here needs the app. Download the per-test results of a nightly run and point the commands
at them:

```bash
gh run download <run id> --dir reports --pattern 'playwright-results-e2e-nightly-*-results'
HEALTH_REPOSITORY=paranext/paranext-core HEALTH_RUN_ID=<run id> HEALTH_EVENT=schedule \
  HEALTH_BRANCH=main HEALTH_SHA=<commit of the run> HEALTH_STARTED_AT=<ISO start time> \
  npx tsx e2e-tests/health/cli.ts record --reports reports --shards 8 --out history
GITHUB_TOKEN=$(gh auth token) npx tsx e2e-tests/health/cli.ts report --history history --out report.json
npx tsx e2e-tests/health/cli.ts issues --report report.json
npx tsx e2e-tests/health/cli.ts board --report report.json --out board
```

`issues` without `--apply` sends nothing.

## What it cannot see

- A run older than the history. A test that failed in every run on record has no range to name.
- A part of the run that failed before its specs started. Its tests are absent from that run; the
  board shows the run with a `?`.
- Why a test failed. The ranking reads which files a change touched, not what the change did.
