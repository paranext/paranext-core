---
title: Electron Upgrade Guide
description: How to upgrade Electron, and the Node.js version it bundles, across every repo that builds or runs Platform.Bible code.
---

# Electron Upgrade Guide

How to move Platform.Bible to a new Electron version. An Electron upgrade is never one repo's change: Electron bundles its own Node.js, and that Node.js version is pinned in every repo that builds or runs our code, so each upgrade touches core, both extension templates, the extension repos, `scripture-editors` and Paratext 10 (`paratext-10-studio`).

This guide is the process and the checklist. It is not a plan: each upgrade writes its own design and plan, because what breaks depends on which Electron, Chromium and Node.js majors it crosses.

**Maturity:** as of 2026-11-30 this guide has been distilled from one upgrade, Electron 39.8.8 → 45 (PT-3111, November 2026). The design and plan of that run are kept beside it as a worked example, marked historical: [design](../designs/2026-11-10-electron-upgrade-design.md), [plan](../designs/2026-11-10-electron-upgrade-plan.md). The next upgrade (Electron 46, PT-5118) is the first to follow the guide; fold what it teaches back in here.

## The rule: Node.js moves only with Electron

See `adr-node-version-follows-electron` in [Architecture-Decisions.md](Architecture-Decisions.md) for the reasoning.

- **Same major as the shipped Electron's Node.js, and never a newer minor**, in every repo that builds or runs our code: core, both templates, the extension repos, `scripture-editors`, `paratext-10-studio`. A newer development minor is the hazard: Node.js minors add APIs, `@types/node` doesn't tell minors apart, so code passes typecheck and tests and then fails in the app. Patch differences, and an older development minor, are harmless.
- **An upgrade sets every `volta.node` to the Node.js the new Electron bundles.** Electron's [release list](https://releases.electronjs.org/) shows each release's Node.js. Volta's `package.json` field needs an exact version (a hand-written `"24"` fails with `Could not parse version`); `volta pin node@<major>.<minor>` resolves the newest matching patch and writes it. Core's extensions inherit the root pin (`"extends": "../../package.json"` in their `volta` blocks); don't give one its own pin.
- **`@types/node` follows the major** everywhere it is declared (12 `package.json` files in core as of 2026-11-30: `git grep -l '"@types/node"' -- '*package.json'`).
- **Pin Electron exactly** (no `^`). Electron changes its Node.js minor within a major, on its own minor releases (Electron 43 went from Node.js 24.17 to 24.22). A later Electron release in the same major doesn't move the other repos' pins, since its Node.js is the same or newer; only a major upgrade does.
- **Raise core's `engines.node` last**, once every repo that installs core in CI is on the new Node.js. Raising it with the upgrade makes those repos print `EBADENGINE`, or fail where engine checks are strict.

## Before you start

1. **Pick the target.** Check Electron's [support schedule](https://releases.electronjs.org/schedule): the target's end-of-support date sets the deadline for the upgrade after it. Note which operating system versions the target drops (Electron 44 dropped macOS 12); that goes in the release notes.
2. **List every repo that installs core in CI** by searching, not from memory. Electron 45's design missed two:

   ```bash
   gh search code "paranext-core path:.github/workflows" --json repository,path --limit 100 \
     --jq '.[] | "\(.repository.nameWithOwner) \(.path)"' | sort
   ```

   The results include repos outside the paranext organization and personal forks. Sort each hit into: a template, a template-derived repo, a hand-edited repo (`scripture-editors`), the downstream product (`paratext-10-studio`), or not ours. Agree the scope with the lead. Repos outside the scope still get the announcement (see "Telling people").
3. **Check each template-derived repo still links to its template.** `git subtree` finds an extension's last template sync from the newest commit carrying `git-subtree-dir:` / `git-subtree-split:` lines. A renamed folder reports "never added", and a wrong record makes the next update silently reset the extension. Electron 45 needed a re-link first (paratext-assistant #379). How to repair a link: paranext-multi-extension-template's README, "Re-linking an extension to the template". How to check before an update: the `update-from-templates` skill (paranext-core #3051, open as of 2026-11-30).
4. **Read what changed, for every major you cross**: Electron's [breaking changes](https://www.electronjs.org/docs/latest/breaking-changes), the Chromium release notes, and Node.js's semver-major changelogs (`CHANGELOG_V<NN>.md` in nodejs/node) and deprecations page. For each removed or changed API, grep our code for its call shape (see `.claude/rules/grep-safety-net.md`) and record a verdict per hit in the design.
5. **Write the design and plan** for this upgrade, with a dated "current state" section. The worked example's sections are a reasonable starting outline.

## Order of work

The order Electron 45 settled on, after the design's first order was changed in review:

1. **Prerequisites.** Repairs the steps below depend on: subtree re-links, and core lockfile fixes. A new Node.js major brings a new npm major, which may reject lockfile entries the old npm accepted. Templates and extension repos install core `main` with `npm ci --ignore-scripts` on *their own* Node.js, so check core's lockfile under the new npm before they move (Electron 45 needed #3005; #3009 added `npm ls --all --package-lock-only` to `test.yml` so the problem can't come back unnoticed).
2. **Spikes** for anything only a packaged build shows (for Electron 45: certificate handling in both network layers, and `safeStorage` on the confined Linux snap). Each spike gets a negative control on the old Electron, so a pass proves the new version and not the test setup.
3. **Core's upgrade PR and Paratext 10's PR, together.** Paratext 10 builds core from `main`, so prepare and test its PR against the core PR branch (`productInfo.json` `coreRepo.branch`, set back to `main` before merging). The test team's regression pass runs on a Paratext 10 build from that branch, before merging. Merge core, re-run Paratext 10's CI against core's merge commit, then merge it straight away.
4. **Both extension templates.** Their CI installs core `main`, so they follow core.
5. **Core's own template update**, through `update-from-templates`. Apply the templates' changes to core's extensions by hand in step 3, matching the templates' text exactly, so this step merges quietly.
6. **Template-derived repos**, one template update each, then the hand-edited repos.
7. **`engines.node`** in core.

Core goes before the templates so the extension host already runs the new Node.js before any extension type-checks against it. Until the derived repos move, they build with the old Node.js types against a newer runtime, which is safe.

## Core's changes: checklist

- `electron` (exact pin), `volta.node`, `@types/node`.
- **The installed Electron binary.** Since Electron 42 the package no longer downloads it at install; confirm a fresh `npm ci` still gets a binary that `npm start` and the e2e tests find. Deleting `node_modules/electron` first is not needed (tested 2026-11-30 on Windows, Electron 39.8.8 → 45.3.0 with `npm install`). Core's `.erb/scripts/postinstall.ts` runs `install-electron`, and Electron's `install.js` downloads again when `dist/version` differs from the package version. The gap: Electron's `index.js`, which `npm start` uses to find the binary, checks only that one exists, not its version. An install that skipped scripts (`--ignore-scripts`, or a postinstall that failed before `install-electron`) leaves the old Electron running without a word. After installing, check `npx electron --version`; if it's wrong, run `npx install-electron`. Electron's own "Electron failed to install correctly. Please delete `node_modules/electron`…" message appears only when its download fails.
- The packages that have moved with every past upgrade: `node-abi`, `electron-to-chromium`, `browserslist`, `@electron/rebuild`, `@electron/notarize`. Electron 45 also moved `electron-updater` and `electron-log` (rebase `patches/electron-log+<version>.patch`).
- `electron-builder`, pinned exactly: patch files in `patches/` are named for one installed version, and so is the one Paratext 10 adds through `repo-patches/paranext-core.patch`. Regenerate both for the new version, or both builds fail.
- `@playwright/test`, if e2e launches fail against the new Chromium. A new Playwright needs `npx playwright install` locally.
- Stale statements: `git grep -nE "Electron <old major>|Node(\.js)? <old major>"` outside frozen records.

## Where it broke last time

Check each of these for the versions you cross. Each was found on Electron 45, several only after the tests passed:

- **The extension sandbox.** `blockCodeGenerationFromStrings` in `src/extension-host/services/extension-sandbox.util.ts` deletes `globalThis.Function` before extensions activate. Node.js 24's `fetch` (undici) loads lazily and reads `Function` as it loads, so every extension-host `fetch` broke while every test passed. It now warms undici up first. A new Node.js can lazily load something else: test `papi.fetch` and other built-ins from a real extension in the running app, not only in plain Node.js.
- **Electron APIs that went async or were removed**: `safeStorage` (move to the async methods before they are removed; check values encrypted on the old version still decrypt, and the reverse for rollback), and `clipboard` in the e2e tests.
- **Node.js deprecations at runtime**, for example DEP0190 (`spawn` with an args array and `shell: true`).
- **Build targets in each repo's own config.** The template moved SWC to ES2022, where a `const` read inside its own initializer throws (platform-bible-sample-extensions' theme selector). An extension repo's own webpack `target: 'node<NN>'` (sneeze-board's bridge bundle) doesn't move with the template.
- **Packaging.** electron-builder had to learn Electron 45's `<executable>_wer.dll` rename; confirm file names in a built Windows package.
- **Things no test covers.** Diff the logs of the same scripted session on the old and new builds, with `NODE_OPTIONS=--trace-deprecation`, and explain every new warning or error. That diff found the sandbox break.

## Verifying

- `npm run typecheck`, `npm run lint`, `npm test`, `dotnet test c-sharp-tests/`: judge each by its exit code. `npm test` skips every workspace after a core failure, so check all the workspace runs happened.
- The full e2e suite (CI runs only the smoke project).
- CI's `test.yml` on all its operating systems, and packages from `package-main.yml` run by hand (`workflow_dispatch`) on the PR branch.
- Manual checks on packaged builds on Windows, macOS and the Linux snap: whatever the spikes covered, encrypted values in both directions, window drag and tab docking, and `npm run startup-waterfall` against the old build.
- The oldest macOS the target supports may not be available on GitHub's runners or team machines. Say in the PR what was and wasn't tested.

## Merging

- Core's upgrade PR squash-merges as usual. Rollback is reverting that commit and the Paratext 10 PR together.
- Every PR that carries template history (template updates, re-links) merges with a merge commit, never a squash ([Git-Guide](Git-Guide.md) § "Template Updates Exception"), and with an **empty body**: a body listing the branch's commits copies their `git-subtree` lines into the merge commit, and the next update takes the wrong one as its starting point (PT-5115; the `update-from-templates` skill in paranext-core #3051 covers this, open as of 2026-11-30). After merging, check the merge commit's message has no `git-subtree` lines.

## Telling people

- **Developers** (Discord `#platform-changes`): run `npm install` after pulling and check `npx electron --version`; the new Node.js and npm; `npx playwright install` if Playwright moved.
- **Extension authors**: the new Node.js version, and anything they could trip over in the sandbox. Name it a breaking change only if a declared API changed.
- **Release notes**: operating system versions no longer supported, in the first release built on the new Electron.

## After the upgrade

- File the next upgrade's ticket straight away, with the current Electron's end-of-support date in it. Paratext 10 ran an unsupported Electron from May to November 2026.
- Fold what this upgrade taught into this guide. When an upgrade has followed the guide end to end, delete the worked example (`TODO(PT-5118)`).
