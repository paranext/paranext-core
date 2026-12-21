# E2E health

Answers three questions after every nightly end-to-end run, without anyone opening the run:

1. **Which tests are failing, and which change could have broken them?**
2. **Which tests are flaky?**
3. **Which tests are switched off, for how long, and under which ticket?**

The nightly run as a whole cannot answer them: one failing test keeps it red, and every test that
breaks afterwards hides behind it. So this tooling follows each test on its own.

## Terms

The words used here, on the board, in the Discord message and in "Working with E2E Tests" in
`.context/standards/Testing-Guide.md`:

- **Nightly run**: the run of `.github/workflows/e2e-nightly.yml` that CI starts every night on
  `main`. It runs every isolated spec, split over eight runners. This tooling reads its results.
- **Core set**: the small selection of isolated specs that every pull request to `main` must pass,
  as the "E2E core" check. They are listed in `e2e-tests/core-specs.txt`, plus
  `e2e-tests/core-specs-editor.txt` when the pull request touches the Scripture editor or what it
  saves through (`editor_paths` in `.github/workflows/test.yml`).
- **Suspect**: a change merged between the last run a test passed in and the first run it failed
  in, ranked by how likely it is to have broken the test (see "How suspects are ranked" below). A
  suspect is where to look first, not proof of the cause.
- **Group of failures**: the tests that broke in the same night, so that one change probably broke
  them all. They share their suspects, and the board shows them together.
- **Flaky**: a test that sometimes passes and sometimes fails without any change, such as one that
  passed only on its retry. A flaky test is a defect, not something to re-run. What counts as
  evidence is in "What the states mean" below.
- **Switched off**: a test marked `test.fixme`, `test.skip` or `test.fail`, so its result does not
  count. The report's own field for these tests is `parked`, but in the testing guide a "parked"
  spec file is one that no test configuration runs at all.
- **Build cycle**: the weeks in which the team builds features.
- **Cooldown**: the period between two build cycles, when the team fixes and tidies rather than
  building features. Failing, flaky and switched-off tests that are still left get fixed then, and
  switched-off tests are looked at again.
- **Bug-fix developer**: the one developer in each build cycle who works on bug fixes; it is
  someone else every cycle. When no change stands out as the cause of a failure, the bug-fix
  developer picks it up or finds someone who will.

## How it works

`.github/workflows/e2e-health.yml` runs when "E2E nightly" completes, in two jobs. **Analyze** runs
the tooling with a token that can only read:

| Step   | Command         | What it does                                                                                                                    |
| ------ | --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Record | `cli.ts record` | Reduces the run's Playwright JSON reports to one small **run record**                                                           |
| Report | `cli.ts report` | Works out each test's state from the history, groups failing tests that broke together, and ranks the changes merged in between |
| Board  | `cli.ts board`  | Writes the board as `README.md`, described below                                                                                |
| Digest | `cli.ts digest` | Writes the short chat summary, or nothing when the run calls for no action                                                      |
| Issues | `cli.ts issues` | Plans the issues the report calls for                                                                                           |

**Publish** holds the write access and runs only git, curl and jq: it adds the run record and the
board's `README.md` to the `e2e-health-data` branch and posts the chat summary, when there is one.

Only a nightly run that tested a commit of the default branch is recorded. Several attempts of one
run count as one run; a test that failed in one attempt and passed in another counts as flaky.

## What the states mean

| State        | Meaning                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| passing      | Passed its first attempt in the newest run, and the window shows no sign of flakiness                                                                                                                                                                                                                                                                                                                    |
| failing      | Failed every attempt of the newest run. A test with signs of flakiness counts as failing only after three failed runs in a row                                                                                                                                                                                                                                                                           |
| flaky        | In the window it passed only on a retry, or passed and failed on the same commit, or changed between passing and failing three times or more                                                                                                                                                                                                                                                             |
| switched off | Marked `test.fixme`, `test.skip` or `test.fail`, so it does not count. `test.fixme` and `test.fail` say the test or the product is broken, and their reason must name a ticket; `test.skip` says the test cannot run here, and needs only a reason. The report's own field for these tests is `parked`; in the testing guide, "parked" means something else: a spec file that no test configuration runs |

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
- The switched-off tests, with ticket, reason and how long they have been switched off.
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

## Issues

The report also plans the GitHub issues it calls for: one for each group of failing tests and one
for each flaky test. The plan is in the Analyze job's summary and in `issue-plan.json` in the run's
`e2e-health` artifact. Carrying it out is not part of this version: no issue is opened, updated or
closed.

## The Discord message

With the channel's webhook address saved as the secret `E2E_HEALTH_DISCORD_WEBHOOK`, the digest is
posted to Discord after a run that calls for action:

- some tests are failing. The message is repeated after every run until they are fixed, as a
  reminder;
- or a test became flaky with this run: it was neither flaky nor failing as of the run before.

After any other run nothing is posted. A posted message also lists the switched-off tests that need
a decision, but those alone never cause one. The message names nobody.

## Trying a change before it merges

Start your branch's version of the workflow by hand against a recent nightly run, and publish to a
scratch branch instead of the board:

```bash
gh workflow run e2e-health.yml --ref <your branch> \
  -f run_id=<nightly run id> -f data_branch=e2e-health-scratch-<a short name>
```

The `data_branch` input accepts only `e2e-health-data` (the default, and the real board) or a name
starting with `e2e-health-scratch-` followed by letters, digits, `.`, `_` and `-` only (no `/`, so a
branch name such as `pt-1234/my-change` cannot be pasted in as it is); any other name stops the run
before it reads or writes anything.

A run started by hand from any branch other than `main` must name a scratch branch: it runs that
branch's unmerged code, so it is refused when it would publish to the real board. A run on a
scratch branch posts nothing to Discord. It starts from that branch's own history, which is empty
the first time, and a second run with the same run id finds the run already recorded and rebuilds
nothing: use a new scratch name, or leave `run_id` empty to rebuild the board from the history as
it is. Delete the scratch branch once your pull request has merged.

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
