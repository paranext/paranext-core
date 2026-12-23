# E2E Test Instructions

Linux, including WSL2, is the supported platform for the isolated suite; native Windows and macOS
are best effort. To run it natively on Windows, see `tests/isolated/README.md#running-on-windows`.
Run the subset for the area you changed: the full isolated run takes about an hour.

## Where to put new E2E tests

| What you're testing | Where it goes | How to run |
|---|---|---|
| Core happy path (app launch, basic nav) | `tests/smoke/` | `npm run test:e2e:smoke` (also CI) |
| Bare-Electron check of an Electron behavior the dev app can't show | `tests/smoke/` (see its README) | `npm run test:e2e:smoke` (also CI) |
| Feature tests, state-mutating flows | `tests/isolated/` | `npm run test:e2e:isolated <subset>`, or `all` for every spec (the bare form lists the subsets and exits 1) |
| Tests needing real Marble resources (local-only) | `tests/enhanced-resources/` | app running, then `npx playwright test --config e2e-tests/playwright-cdp.config.ts tests/enhanced-resources/` (collects only its local-only specs; the rest are parked, see below) |

On WSL2, prefix a suite that launches its own Electron with `e2e-tests/run-e2e-wsl.sh --wrap` to
keep its windows off the Windows desktop — e.g.
`e2e-tests/run-e2e-wsl.sh --wrap npm run test:e2e:isolated find`.

This does nothing for suites that attach to an app you started separately — `fixtures/cdp.fixture.ts`
over port 9223, and the two `*-commands.spec.ts` files' `fixtures/papi-live.fixture.ts` over port
8876. Between them that is `tests/attached/`, the local-only part of `tests/enhanced-resources/`, and
the parked `tests/markers-checklist/` and `tests/manage-books/`, which no config collects. Start the app with
`./.erb/scripts/refresh.sh` — on Linux that already runs it under its own Xvfb — and run the
collected ones through `playwright-cdp.config.ts`, which has no globalSetup.

### Local-only directories

These three directories under `tests/` are not part of any standard run, and no CI job collects
them (see "What CI runs" below). "Parked" means no config collects the file: it is kept as the
written scenarios for work still to be done, and its header says so. Each directory's README is the
detailed source — every file, its status, what it needs and how to bring it back into use.

| Directory | Status | Owner | What you must know before running anything |
|---|---|---|---|
| `tests/enhanced-resources/` | The local-only specs are run by hand; the rest are parked (`PARKED_ENHANCED_RESOURCES_SPECS` in `e2e-tests/parked-enhanced-resources.ts`) | Epic PT-2021 "Enhanced Resources" | The local-only specs need real Marble resources (paid, not in CI) and an app in Power mode. The parked `text-collection-schema.spec.ts` overwrites a project setting and your Text Collection overlay, and restores neither — point it only at a throwaway project. |
| `tests/manage-books/` | All parked | Epic PT-1779 "Manage Books in a Project" | **DESTRUCTIVE.** Three of its specs, and the second `describe` of `manage-books-commands.spec.ts`, delete, create or copy books in the real projects the app holds, with no restore. Only that file's first `describe` writes nothing. |
| `tests/markers-checklist/` | All parked; never run to completion | Epic PT-2049 "Inventory & Checklists" | The four UI specs need an app in Power mode and the `wgPIDGIN` project; `markers-checklist-commands.spec.ts` needs an app you started yourself (PAPI websocket on port 8876) and any Paratext (USFM) project. |

**An attach-based spec must not live under `tests/isolated/`.** `playwright-cdp.config.ts` ignores
that tree, and the `isolated` project's globalSetup refuses to start while an app holds port 8876 —
which is exactly the state an attach spec needs. A spec in the wrong tree is unrunnable by either
config. Put it in `tests/attached/`.

**Feature-specific isolated tests belong in `tests/isolated/`** — not in their own directory.
The `isolated` project covers the whole `tests/isolated/` tree, so a new spec file there is
immediately discoverable and runnable without any config changes.

Only create a new top-level directory under `tests/` if the tests genuinely cannot share a
project entry with `isolated/` (e.g., they need a completely different fixture or launch
strategy). If you do, register a named project in `playwright.config.ts` whose specs launch their
own Electron, as the `isolated` and `smoke` projects do, and add a `test:e2e:<name>` npm script if
the suite is meant to be run routinely.

### The isolated e2e map

A new subset directory or loose spec under `tests/isolated/` needs an entry in
`tests/isolated/subset-sources.json`: `main` lists the source prefixes the group is about,
`incidental` the source it only drives. `e2e-recommendations.test.ts` fails when an entry is
missing, and when a tracked file under `src/`, `extensions/src/` or `c-sharp/` that the app never
loads (a dotfile, a license, a story, a file type the app does not read) is still classified as
runtime code. If the file is app code of a new type, add its extension to `LOADED_EXTENSIONS` in
`e2e-recommendations.test.ts` (one file of a type the app does not load that still changes what it
does goes in `APP_CODE_EXCEPTIONS` beside it); otherwise add its shape to `NON_RUNTIME` in
`e2e-recommendations.ts`.

The test also fails when a runtime file that matches an `editor_paths` entry in `test.yml`
reaches no key through `main`: add it to the right key.

A prefix that names a file that no longer exists does not fail the test:
`e2e-recommendations.ts` reports it as `stalePrefixes`, and `/review-paratext` shows it to the
author as a warning, so moving or deleting a source file a prefix names means updating the
prefix.

`/review-paratext` uses the map to recommend which subsets to run. A new
`scripture-editor/no-unasked-edits-*.spec.ts` needs no key of its own: the prefix key
`scripture-editor/no-unasked-edits-` covers it.

`/review-paratext` stops asking whether a branch needs a new e2e test once the report's
`specsChanged` is true: the branch changes an e2e spec or its support code (any file under
`tests/` or `fixtures/`, any `.ts` under `reporters/`, the global setup or teardown, a Playwright
config, `scoped-cleanup.ts`, `parked-enhanced-resources.ts`, `run-isolated.mjs` or `run-e2e-wsl.sh`,
except unit tests, Markdown files and `tests/isolated/subset-sources.json`).

## What NOT to do

- Do not leave a spec that no config runs. Either get it running, or park it: an ignore entry in
  the config (for `tests/enhanced-resources/`, an entry in `PARKED_ENHANCED_RESOURCES_SPECS`), a
  PARKED header naming the owner epic, and an entry in the directory README saying what it needs.
- Do not put feature tests in `smoke/` — smoke tests are for the core happy path (plus the
  bare-Electron checks its README describes) and must stay fast and CI-green.
- Do not use `manage-books/`, `markers-checklist/` or `enhanced-resources/` as models — those are
  parked or local-only suites (see "Local-only directories") not wired into any standard test run.
  See the README in each directory.
- Do not create a new top-level directory just to give a feature its own folder; prefer adding
  a well-named spec file to `isolated/` instead.
- Do not give every check in `isolated/` its own `test()`: each `test()` on `isolated.fixture`
  starts its own app. Checks that can share one launch state are `test.step()`s of one `test()`;
  see the docblock at the top of `fixtures/isolated.fixture.ts`.
- In a spec you write or change, do not hard-code `Home`, `End`, `Control+Home` or `Control+End`:
  Chromium on macOS does not move the caret on them, and older specs that still do are not a model.
  Use the constants in `fixtures/caret-keys.ts`, and for chords that differ only by modifier (undo,
  copy, paste) press Playwright's `ControlOrMeta+…`.

## State that leaks between runs

None of this is visible in CI: CI runs on a fresh checkout with no `dev-appdata/`, so it always
sees defaults while a developer machine accumulates residue. "Green in CI, red for me" is usually
one of these.

- **`preConfigureSettings` MERGES into `dev-appdata/data/settings.json`. A launch fixture restores
  it from its own teardown, after the app closes, not a test-framework `afterAll`** — the one
  exception is `window-layout-persistence.spec.ts`, which manages its own launches by hand instead
  of going through a fixture (see its own docblock) and does restore via `test.afterAll`. A
  run whose process is killed outright (Ctrl+C, a crashed worker) never reaches that teardown and
  never restores. The `multi-window` specs pin `'platform.interfaceMode': 'power'`, so a killed
  multi-window run leaves the whole checkout in Power mode. A suite that pins nothing inherits it.
  With no pin at all the app falls back to `'simple'` (`src/renderer/hooks/use-interface-mode.hook.ts`).
  - Check it first when a suite behaves differently than it did yesterday: `cat dev-appdata/data/settings.json`
  - A suite that depends on a mode selects it with `test.use({ interfaceMode })` — except
    `comment.fixture`, which hardcodes `'platform.interfaceMode': 'simple'` and exposes no such
    option, so `test.use({ interfaceMode })` there does not fail to collect: Playwright silently
    registers it as an inert plain-value fixture nothing in comment.fixture ever reads, so the mode
    stays whatever the fixture hardcoded. The other launch
    fixtures seed the declared value and then assert the app came up in it, so there is nothing
    extra to declare and nothing to forget. Attach-mode suites cannot seed, so `cdp.fixture` keeps an
    assert-only `test.use({ requiredInterfaceMode })` instead. `enhanced-resources.fixture.ts` is a
    second instance of the same inert-plain-value shape: it supplies `requiredInterfaceMode: 'power'`
    as a plain value rather than an option, because Playwright's types reject a derived test
    re-declaring an option its base already declares — so `test.use({ requiredInterfaceMode })` in a
    spec on that fixture is silently inert too. A spec in that suite needing a different mode imports
    `cdp.fixture` directly, as `tests/enhanced-resources/text-collection-schema.spec.ts` does. Either way the check confirms the app
    IS in that mode — which is what the layout depends on — rather than proving a particular seed is
    what put it there; for `'simple'` an app that was never pinned satisfies it, because that is the
    contributed default. It reads `platform.interfaceMode` from the settings service over PAPI, NOT
    from
    `document.body[data-interface-mode]`: that attribute renders `readCachedInterfaceMode() ??
    'simple'` synchronously, before its own settings round-trip resolves, so polling it for
    `'simple'` can pass on the seed alone and never exercise the check. See `assertInterfaceMode`
    in `fixtures/helpers.ts`.
- **Find search history persists to `dev-appdata/extensions/platformScripture/user-data/`**, caps at
  15 entries, and survives the test, the Electron process, and the whole run. A history assertion
  that passed yesterday can fail today on what an earlier run left behind.
- **The real OS clipboard is shared with the developer's desktop, and nothing restores it.**
  `clipboard-usfm-round-trip.spec.ts` reaches it through the retrying helpers in
  `fixtures/helpers.ts` (`writeClipboardText`, `readClipboardText`, `readClipboardHtml`,
  `readClipboardTextAndHtml`, `writeClipboard`), which call Electron's main-process `clipboard` module from
  `electronApp.evaluate` — outside the renderer's permission surface. Every main-process clipboard
  call in `e2e-tests/` goes through them, so a dropped debugger link is retried. A run leaves its
  last payload sitting in the machine-wide clipboard. It is not confined by `isolatedProjectRoot`
  or the temp `userDataDir`, which do contain everything else that spec touches. Two consequences:
  a paste in the developer's own editor after a run yields test USFM, and a spec that reads the
  clipboard must overwrite it with a sentinel before the copy it means to measure — otherwise the
  read cannot distinguish its own copy from what a previous run or retry attempt left there.

## Reading a failing run

- **`Window URL: chrome-error://chromewebdata/`** — the renderer dev server on port 1212 is dead;
  the app cannot load anything. Every subsequent test fails at its full timeout. This is an
  environment failure, not a branch regression. Its output is captured at
  `e2e-tests/.dev-server.log`.
- **A whole file reported "did not run" / "skipped"** — a worker died. Read the FIRST failing test in
  that file; the skips are downstream of it. The `no-silent-skips` reporter fails a run in which
  tests are reported skipped that nobody asked to skip.
- **`%localization_key%` text in a failure screenshot** — the assertion ran before the localization
  data provider answered. `waitForAppReady` does not cover this. The raw keys are WIDER than the
  strings they stand for, so geometry assertions report overflow that is not real.
- **Fail-then-pass is reported as "flaky", and flaky is a defect.** `retries` is 1 locally and 2 in
  CI's smoke run; the `e2e-core` and nightly jobs allow one retry and name each test that needed
  it in a warning, and the nightly run fails on such a test. Never re-run to get green: an order-dependent test is telling you it depends on state it does
  not control.
- **`PAPI websocket server failed to bind: listen EADDRINUSE …` or `Settings service undefined`** —
  a previous app instance still holds port 8876, so the new app's server can't bind and its
  renderer connects to the leftover one instead. Check the app's own log (`logs/main.log` under its
  temp profile) for what it saw, and `netstat -ano | findstr :8876` (Windows) or `ss -ltnp` (Linux)
  for who holds the port; see `tests/isolated/README.md` for the Windows recovery commands.

## What CI runs

- **Every pull request:** the smoke suite (in the build jobs of `.github/workflows/test.yml`), and
  the `e2e-core` job: the isolated specs listed in `e2e-tests/core-specs.txt`, plus those in
  `e2e-tests/core-specs-editor.txt` when the pull request touches a path matched by `editor_paths`
  in `test.yml` (the Scripture editor, what it saves through, and the editor list's own specs; the
  full list is described beside `editor_paths`). If the changed-files lookup fails, both lists run.
  To add or remove a spec, edit the list.
- **Every night** (`.github/workflows/e2e-nightly.yml`, also startable by hand): every isolated
  spec, split over eight runners. GitHub runs the schedule only on `main`. A test that turns red in
  the nightly run belongs to the author of the change that broke it, who fixes it; when no change
  stands out, the bug-fix developer picks it up or finds someone who will (see "Working with E2E
  Tests" in `.context/standards/Testing-Guide.md`). A run started by hand on a feature branch
  belongs to that branch's owner. GitHub e-mails a failed scheduled run only to whoever last changed
  its schedule line, so check the Actions tab, or the Discord message the health workflow posts
  when there is something to act on.
  After each nightly run, `.github/workflows/e2e-health.yml` works out which tests are failing,
  flaky or switched off and which changes could have broken them; see `e2e-tests/health/README.md`.
- Both run on Linux with **one retry**. A test that passed only on its retry is named in a warning
  on the run ("E2E test passed only on its retry"): treat it as a defect, like any flaky test. On
  the nightly run it also fails the run (`--fail-on-flaky-tests`), since nobody opens a green nightly
  run and it blocks no pull request. Each failed attempt keeps, in the run's `playwright-results-…`
  artifact, a failure screenshot (`failure.png`), Playwright's `trace.zip` (the test's steps and
  output, no DOM) and, for specs on `fixtures/isolated.fixture.ts`, `electron-trace.zip`: a DOM
  trace of the app, lost if the app had already died or the run ran out of time during that test.
  The specs stop on their own before the job's time limit, so the reports still upload; a warning
  says when they ran out of time. A spec failure in `e2e-core` fails its check, like a failing
  unit test, and so does running out of time; a test that passed only on its retry stays a warning
  there.

## Window size and DevTools

- Docked DevTools takes ~555px out of the renderer's layout viewport, so an 800px window lays the
  title bar out in 245px and every geometry assertion is wrong. Launch with `PT_NO_DEVTOOLS=true`.
- macOS will not make a window taller than the screen's work area (about 1000px on a laptop) unless
  it is created with `enableLargerThanScreen`. The launch helper sets `PT_ALLOW_LARGER_THAN_SCREEN`
  for that, so a 1920x1080 spec runs on a laptop. An app you start yourself gets it only if you
  export `PT_ALLOW_LARGER_THAN_SCREEN=true`; `refresh.sh` maximizes on macOS, so an attach-mode spec
  that needs 1920x1080 on a laptop needs the app started with that and `--window-size 1920x1080`.
- `--maximize` is a no-op under a bare Xvfb — there is no compositor to honour it. Pass an explicit
  size.
- The size must be its own argv token: `--window-size 1920x1080`. The `--window-size=WxH` form never
  matches, because the flag is looked up by exact token (`src/node/utils/command-line.util.ts`).

## Killing a run

**Killing Electron is not killing the run.** Playwright respawns it. Kill the runner tree from the
`xvfb-run`/`npm` root, then confirm with `pstree` that nothing survives. A surviving runner keeps
spawning Electron on `:0`, outside any Xvfb wrapper, alongside a correctly wrapped run — which looks
exactly like the wrapper having failed.

Ports are shared across sessions and worktrees: 8876 (PAPI), 1212 (renderer dev server), 9223 (CDP).
The `isolated` project's globalSetup refuses to start while 8876 is bound. `npm stop` kills by
process NAME machine-wide and will take out another session's app, so identify the owner first with
`readlink /proc/<pid>/cwd`.

## Inspecting an Xvfb display

```bash
# xvfb-run's display needs its own auth file, or these fail with "Authorization required"
XAUTHORITY=$(pgrep -af 'Xvfb :99' | grep -oP -- '-auth \K[^ ]+') xlsclients -display :99
XAUTHORITY=$(pgrep -af 'Xvfb :99' | grep -oP -- '-auth \K[^ ]+') xwininfo -display :99 -root -children
```

`xvfb-run --auto-servernum` silently moves to the next free number when one is taken. **Pin the
display (`xvfb-run -n 105`) before concluding anything from what is on it** — otherwise you may be
reading another session's run.
