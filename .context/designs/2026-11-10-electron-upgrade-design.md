# Electron upgrade: 39.8.8 → 45, Node.js 22 → 24, and removing the leaked-certificate workaround

> **Frozen record — historical, temporary.** The approved design of 2026-11-10 (PT-3111) for the
> Electron 39.8.8 → 45 / Node.js 22 → 24 upgrade, kept only as a worked example for
> [Electron-Upgrade-Guide.md](../standards/Electron-Upgrade-Guide.md) while that guide matures. Do
> not follow it for another upgrade: start from the guide and write that upgrade's own design. The
> code is the authority on what was built; this document is not updated.
> TODO(PT-5118): delete this file once the Electron 46 upgrade has followed the guide end to end.

PT-3111 · Post-release work list item 1 · context PT-4912 (workaround), PT-4913 (Won't Do),
PT-4525 (out of scope)

## Why

Paratext 10 ships Electron 39.8.8, which has been out of support since 2026-05-05. In October 2026
eight eMudhra intermediate certificate keys leaked, and Electron 39 trusts them in both its Node.js
and Chromium layers. PT-4912 blocked them inside the app as a stopgap (marked `TODO(PT-3111)`). The
real fix is a supported Electron that blocks them itself; then the stopgap comes out.

This upgrade aims for the longest support, tempered by impact, within the post-release work, which
finishes by the end of 2026.

## Decisions already made (Ira, 2026-11-10)

- **This upgrade goes to Electron 45** (latest 45.x; 45.2.3 as of 2026-11-04; supported until
  2027-04-27). Electron 46 (stable 2027-01-05) is out of scope: a separate, later upgrade.
- **Drop macOS 12.** Electron 44+ needs macOS 13 or later.
- **One core PR.** The npm-audit sweep (post-release item 12) and PT-4525 (electron-builder snap
  migration) stay separate. PT-4525 is listed as context only on the post-release work list
  ("Context tickets are background only and are not in scope").
- **Move `safeStorage` to the async methods now** (46 removes the sync ones).
- **Core merges only after post-release item 8** (the test team's regression tests passing again).
  PT-4008 was taken out of this gate on 2026-11-18: an editor change with no tie to the upgrade.
- **The test team's regression pass runs before merge**, on a build of the PR. Item 8's wait leaves
  room for it. Fix what it finds before merging.
- **The `checking-assistant` re-link goes first**, before the template work.
- **Out of scope repos:** `paranext-extension-sneeze-board`, `paratext-biblical-terms-extension`
  (neither ships).

## Goals, non-goals, anti-goals

**Goals**
- Electron 45 and its Node.js 24 everywhere the app's code runs or is built: core, both extension
  templates, the extension repos, `scripture-editors`, and Paratext 10's build.
- The leaked eMudhra certificates are refused by Electron itself, so the PT-4912 workaround is
  deleted.
- Everything works as it does today on Windows, macOS 13+ and the Linux snap.

**Non-goals**
- Electron 46, electron-builder 27, `crashReporter`, auto-update, the snap's core24 migration
  (PT-4525), the npm-audit sweep.
- New features that Electron 45 or Chromium 156 make possible.

**Anti-goals (a failure even if it builds)**
- Removing the workaround without proof, on packaged builds, that the new Electron refuses the
  leaked certificates in both layers.
- Values an extension encrypted with `papi.dataProtection` becoming unreadable after the upgrade.
- A template merge that silently drops template changes (see the `checking-assistant` re-link).
- Squash-merging any PR that carries template history.

## Current state (as of 2026-11-10)

- Core: `electron` 39.8.8, `volta.node` 22.22.1, `engines.node` `>=22.18.0`, `@types/node`
  `^22.19.13` in 12 `package.json` files, electron-builder 26.7.0 installed (`^26.0.16`) with
  `patches/app-builder-lib+26.7.0+002+rename-gnome-platform-plug.patch`, `electron-log` 5.4.1
  with `patches/electron-log+5.4.1.patch`.
- `extensions/src/platform-enhanced-resources/package.json` pins its own `volta.node` 22.22.0; the
  other core extensions inherit the root pin (`"extends": "../../package.json"`).
- Both extension templates, `paratext-bible-internal-extensions`, `paratext-assistant`,
  `paratext-bible-extensions`, `platform-bible-sample-extensions` and
  `scripture-forge-platform-extensions` pin Node.js 22.22.0 and `@types/node` `^22.19.13`.
  `scripture-editors` pins Node.js 22.22.0 and `@types/node` `^22.19.17`.
- `paratext-10-studio` pins Node.js 22.22.1 and `@types/node` `^20.16.11`. It builds core from
  `main` (`productInfo.json` `coreRepo`), `scripture-editors` (`build.devPackageRepos`),
  `paratext-bible-internal-extensions` and `paratext-assistant`. Its
  `repo-patches/paranext-core.patch` changes core's `package.json` and adds
  `patches/app-builder-lib+26.7.0+001+mercurial-snap-parts.patch`.
- Linux title bar baseline on Electron 39.8.8: PT-3111 comment 28777 (VMware: all good; WSL: all
  good except maximize, a WSLg limitation).

## What has to change

### Step 1: re-link `checking-assistant` (first; its own PR in `paratext-assistant`)

**The problem.** #79 (2026-08-11) renamed the subtree folder `src/paratext-assistant` to
`src/checking-assistant` (`package.json` 95% similar). `git subtree` finds an extension's last
template sync by searching commit messages for `git-subtree-dir: <folder>`, and every record still
says `src/paratext-assistant`. The last one is `e736c7d3` (2026-06-08), synced to template commit
`5f44a9d` (2026-05-12). So `git subtree pull --prefix src/checking-assistant …` fails with "can't
squash-merge: 'src/checking-assistant' was never added", and the multi-extension template's
`update-from-templates` (`lib/update-from-templates.ts`) skips the folder. It has missed every
template change since 2026-05-12, and would miss the Node.js 24 bump too.

**The fix, proven in a scratch clone on 2026-11-10.** Make a marker commit that records the new
folder name against the true last-synced template commit, and merge it without changing any files:

```bash
# Remote name matches SINGLE_TEMPLATE_NAME in the repo's lib/git.util.ts
git remote add paranext-extension-template https://github.com/paranext/paranext-extension-template.git
git fetch paranext-extension-template main
tree=$(git rev-parse 5f44a9d^{tree})
marker=$(printf "Squashed 'src/checking-assistant/' content from commit 5f44a9d\n\ngit-subtree-dir: src/checking-assistant\ngit-subtree-split: 5f44a9d8e18908374962a482f74d2cc76270f91c\n" | git commit-tree $tree)
git merge -s ours --no-ff --allow-unrelated-histories $marker -m "Re-link src/checking-assistant to the extension template" -m "Merge commit '$marker' as 'src/checking-assistant'"
git diff HEAD~1 HEAD   # must be empty
git subtree pull --prefix src/checking-assistant paranext-extension-template main --squash
```

**What the scratch run showed.**
- The marker is parentless with the "content from commit" message: byte for byte what
  `git subtree add --squash` makes (`new_squash_commit` / `squash_msg` in git-subtree). A marker
  parented on `e736c7d3` also works, but `git subtree` never makes that shape.
- The marker merge changes no files.
- The pull brings in exactly the template changes since `5f44a9d` (as of 2026-11-10: #160 ES2022
  in the SWC config, #162 `@sillsdev/scripture` 2.1.0, #163 staging core's dev packages before
  installing), matching `git diff --stat 5f44a9d paranext-extension-template/main`. Nothing outside
  `src/checking-assistant` changes.
- Expected conflicts: `package.json` (the extension's own `platform-bible-utils` path, and the
  `@sillsdev/scripture` bump), `webpack/webpack.config.base.ts` (resolve hunk by hunk, keeping the
  extension's own edits; taking the template's whole file loses them), and a modify/delete on
  `package-lock.json` (delete it, as `update-from-templates` would).
- A second pull reports "Subtree is already at commit …" (the template head), so the link holds.
- The template's documented alternative (move the folder aside, `npm run create-extension`, put it
  back) records the *current* template head as synced, so the changes since `5f44a9d` are skipped
  for good and nothing says so.

**In the real PR:** run the formatter, build and test; explain the marker in the PR body (no file
changes; it records `5f44a9d` as the last synced template commit for the new folder). **Merge with a
merge commit, never squash** (Git-Guide): a squash drops the marker and the squash commit, and the
folder is back to "never added".

### Step 2: both extension templates (after step 1)

`paranext-extension-template` and `paranext-multi-extension-template`: `volta.node` → the Node.js
version Electron 45 bundles (24.22.2 as of 45.2.3), `@types/node` → `^24`. Their CI checks out
core `main` and installs it with the template's own Node.js; Node.js 24 handles core's current
Node.js 22 setup, so these do not wait for core.

### Step 3: derived repos (after step 2)

Bring the bump in through each repo's normal template merge, not hand edits:

| Repo | How |
| --- | --- |
| `paratext-bible-internal-extensions` | multi-template merge + `update-from-templates` (subtrees `paratext-bible-marketplace`, `paratext-bible-send-receive`) |
| `paratext-assistant` | multi-template merge + `update-from-templates` (`checking-assistant`, re-linked in step 1) |
| `paratext-bible-extensions` | multi-template merge + `update-from-templates` (`paratext-bible-text-collection`, `paratext-bible-word-list`) |
| `platform-bible-sample-extensions` | multi-template merge + `update-from-templates` (4 subtrees) |
| `scripture-editors` | hand edit (not template-derived): `volta.node` and `@types/node` (`^22.19.17` → `^24`). Its CI reads Node.js from `package.json` (`node-version-file`), so the one pin covers CI. Its tooling declares Node.js 24 support as of 2026-11-10: Nx 22.6.5 (Nx's compatibility matrix lists 24.x for 22.x), pnpm 10.31.0 (`>=18.12`), Vite 7 (`>=22.12`), Vitest 4.1 (`>=24`), tsx, SWC. Build it under Node.js 24 in the PR. Core copies its committed `dist/` from the `platform-yalc` branch, so the bump reaches core only through that branch's normal process |
| `scripture-forge-platform-extensions` | **last, and may be skipped:** multi-template merge + `update-from-templates` (`scripture-forge`) |

All of these PRs are ours to merge (as of 2026-11-10). `scripture-forge-platform-extensions` is not
in the paranext organization and may be dropped from this work, so it goes last.

Until core merges, the app still runs extensions on Node.js 22, so new code in these repos must
not use Node.js 24-only APIs in that window.

### Step 4: core PR + Paratext 10 patch update (merge together, after item 8 and the regression pass)

**Versions**
- **Delete `node_modules/electron` before installing the new version.** Past Electron upgrades
  only installed properly after that folder was removed. Say so in the PR body too, so other
  developers do the same after pulling.
- `electron` → latest 45.x. `volta.node` → the Node.js version that Electron bundles. `@types/node`
  → `^24` in all 12 `package.json` files. `platform-enhanced-resources`: remove its own
  `volta.node` (inherit the root pin) or set it to match.
- The packages that have moved with every past Electron upgrade (#1644, #2090, #2218): `node-abi`,
  `electron-to-chromium`, `browserslist`, `@electron/rebuild` (4.2.x), `@electron/notarize`
  (3.1.x).
- `electron-builder` → **26.18.1 or a later 26.x, pinned exactly** (no `^`): core's
  `app-builder-lib+…+002` patch and Paratext 10's `+001` patch are named for one installed
  version, so drift breaks both. 26.18.1 backports the Electron 45 `electron_wer.dll` rename fix
  (PR #10428, merged 2026-10-24); confirm the rename in a built Windows package. Regenerate
  `app-builder-lib+…+002+rename-gnome-platform-plug.patch` for the new version.
- `electron-updater` → 6.8.x. `electron-log` → latest 5.4.x; rebase `patches/electron-log+…patch`.
- `@playwright/test`: bump to a release that supports Chromium 156 if e2e launches show problems
  (`_electron` itself supports Electron 21+).
- No native modules run inside Electron (`release/app/package.json` has no dependencies), so nothing
  needs rebuilding for the new Node.js ABI.

**Code**
- **`safeStorage` → async** in `src/main/services/data-protection.service-host.ts`:
  `isAsyncEncryptionAvailable()`, `encryptStringAsync()`, `decryptStringAsync()` (returns
  `{ result, shouldReEncrypt }`). `getSelectedStorageBackend()` and `setUsePlainTextEncryption()`
  stay synchronous. Existing ciphertext decrypts with the async API, so no data migration.
  - **The public `papi.dataProtection` API does not change** (my call). The service only encrypts
    and decrypts; callers store the ciphertext, so it has nowhere to put a re-encrypted value.
    Ignore `shouldReEncrypt` (log it at warn level, and file a follow-up) rather than widening a
    public API.
  - Callers as of 2026-11-10: core's `hello-rock3` example, and `scripture-forge` in
    `scripture-forge-platform-extensions`, which Paratext 10 does not build. No shipped extension
    uses it, so going back to an older build after upgrading is not tested (my call).
- **E2e clipboard (Electron 44 made `clipboard` async and removed `readHTML` / `write(data)`):**
  `e2e-tests/fixtures/no-unasked-edits.body.ts` (the evaluate returning `readText()` +
  `readHTML()`) and `e2e-tests/tests/isolated/scripture-editor/clipboard-usfm-round-trip.spec.ts`
  (`readHTML()` and two `clipboard.write({ text, html })` calls). Await the promises; read HTML via
  `read()` / `getType('text/html')`; write via `write([new ClipboardItem(...)])`. Calls that return
  `readText()` / `writeText()` directly already work.
- **Electron binary download (Electron 42+ downloads it on first run of its `bin`, not at
  install):** `electronmon` and Playwright's `_electron` resolve the binary directly, so a fresh
  install may have none. Verify with a clean `npm ci`, then make install and CI fetch it (for
  example `install-electron` in `postinstall:build` and the workflows).
- **Node.js 24 deprecation DEP0190** (`spawn` with an args array and `shell: true`):
  `.erb/configs/webpack.config.renderer.dev.ts` (the `start:preload`, `start:extensions` and
  `start:main` spawns) and `e2e-tests/global-setup.ts`. Warnings only; fix them.
- **Remove the PT-4912 workaround:** `src/node/utils/leaked-certificates.util.ts`,
  `src/main/services/leaked-certificate-check.util.ts`, their tests and
  `src/node/utils/leaked-certificates.test-utils.ts`, and the `TODO(PT-3111)` call sites in
  `src/main/main.ts` (`distrustLeakedCertificateRootsInNode`, `registerLeakedCertificateCheck`)
  and `src/extension-host/extension-host.ts`. `git grep PT-3111 -- src` must come back empty.
- `lib/platform-bible-react/src/utils/focus.util.ts`: Chromium 145 shipped
  `FocusOptions.focusVisible`; at least fix the stale "Electron 39 bundles 142" comment.
  (A source change in `platform-bible-react` needs `npm run build:pbr` and a committed `dist/`.)
- Any docs naming Node.js 22 or Electron 39 as current: update them (`git grep -nE "Electron 39|Node(\.js)? 22"` at implementation time).

**Architecture decisions** (`.context/standards/Architecture-Decisions.md`)
- `adr-leaked-emudhra-certificates-blocked-in-app`: mark it Superseded by this upgrade. If the
  certificate spike shows a layer still needs the workaround, update the entry to say which layer
  stays and why, instead. No new entry: the version this upgrade lands on is not an architecture
  decision.

**Paratext 10 (`paratext-10-studio`), same time as the core merge**
- Its own `volta.node` and `@types/node` (`^20` → `^24`), here rather than in step 3 so Paratext 10
  never builds a Node.js 22 core under Node.js 24 by accident.
- Rebase `repo-patches/paranext-core.patch` onto the upgraded core (it edits `package.json`).
- Regenerate its `app-builder-lib+26.7.0+001+mercurial-snap-parts.patch` for the new
  `app-builder-lib` version, or its build fails.
- **How "together" works** (my call): Paratext 10 builds core from `main`, so its patch cannot
  apply to both the old and new core. Prepare and test the Paratext 10 PR against the core PR's
  branch (`productInfo.json` `coreRepo.branch` set to that branch on the Paratext 10 PR branch
  only, then back to `main` before merge). Merge core, then the Paratext 10 PR straight after; the
  only broken window is between those two merges. Re-run the Paratext 10 PR's CI against core's
  actual merge commit before merging it.
- **Rollback:** revert the core squash commit and the Paratext 10 PR together. Values encrypted
  after the upgrade may be unreadable after a revert (see "Encrypted values survive").

## How we know it works

**Automated checks (core PR)**
- `npm run typecheck`, `npm run lint`, and `dotnet test c-sharp-tests/` each exit 0.
- **`npm test` exiting 0 is necessary but not enough on its own.** It is
  `npm run test:core -- --run && npm run test --workspaces --if-present -- --run`. Exit 0 does
  mean core's Vitest passed and then every workspace with a `test` script ran and passed (the `&&`
  stops on a core failure, and that exits non-zero). What it cannot show:
  - **Which workspaces ran.** `--if-present` skips a workspace with no `test` script without a
    word. As of 2026-11-10, ten have one: `lib/platform-bible-utils`, `lib/platform-bible-react`,
    `lib/eslint-plugin-paranext`, and the extensions `legacy-comment-manager`,
    `platform-scripture-editor`, `platform-enhanced-resources`, `paratext-registration`,
    `platform-scripture`, `platform-get-resources`, `platform-lexical-tools`. Check the log shows
    each of them, so a workspace that lost its script is noticed.
  - **After a failure:** a core flake makes the `&&` skip every workspace. Re-running the flaky file
    alone and seeing it pass is not a pass; run the workspace half
    (`npm run test --workspaces --if-present -- --run`) too.
  - **Everything outside it:** typecheck, lint, C#, e2e, the packaged app, and the other repos'
    tests (each repo's own CI).
  - **Locally, `platform-bible-react`'s Storybook browser project may not start** (Vitest's browser
    port can fall in a Windows-reserved range). Run its `unit` project locally and rely on CI for
    the rest, saying so.
- **CI's `test.yml` green on all three of its OSes** (`windows-latest`, `macos-15`,
  `ubuntu-22.04`) is the authority. It runs `npm ci`, the build, `npm test`, the e2e smoke tests,
  format, lint and packaging.
- The full e2e suite green (CI runs only the smoke project).
- Fresh-clone `npm ci` → `npm start` and an e2e launch work locally and in CI (the binary download),
  both with and without deleting `node_modules/electron` first.

**Leaked certificates, refused by Electron itself** (the PT-4912 test method, from its comments;
all manual, no code is added for this)
- The spike in "Sequencing" proves the mechanism first. Then, on packaged builds from core's CI
  run for the PR on Windows, the Linux snap, and macOS: run `probe.js` (in PT-4912's comment of
  2026-10-26) by hand against the main process (Node.js and Chromium layers) and the extension
  host. All four `we-have-a-problem.com` test sites refused; github.com, registry.paratext.org and
  example.com return 200. (My call: core's packages carry the same Electron as Paratext 10's,
  which is how PT-4912 was proven.)
- Repeat the same manual `probe.js` run once on a packaged Paratext 10 build from the Paratext 10
  PR.
- The logs no longer contain "Distrusted … root certificate(s)" or "Refused the certificate"
  (that code is gone).
- Practicalities: the snap needs `sudo snap connect <snap>:dot-<snap>`; the CI macOS `.dmg` needs
  copying out and ad-hoc re-signing before it launches (`ditto`, `xattr -dr
  com.apple.quarantine`, `codesign --force --deep --sign -`); the extension host's debugger is
  opened with `kill -USR1 <pid>` or `process._debugProcess(<pid>)`.
- Development mode on Windows: an extension-host `papi.fetch` and a web-view fetch to a legitimate
  site both succeed.

**Other manual checks**
- **Encrypted values survive:** on packaged builds on each OS (including the confined snap), a
  value encrypted through `papi.dataProtection` on the current build (Electron 39) decrypts on the
  upgraded build, and a fresh encrypt/decrypt round trip works. A revert to Electron 39 may not
  read values encrypted after the upgrade; no shipped extension encrypts today, so that is
  accepted and stated in the PR.
- **Linux title bar** (Electron 43 changed the window controls to follow the desktop's layout and
  rounds frameless windows): repeat PT-3111 comment 28777's checks on VMware (Paratext 10 build)
  and WSL (core). Expect the same results, maximize in WSL excepted.
- **Chromium 143–156 changes that might touch us:** dragging the window by the top bar (Chromium
  152 renamed `app-region` to `window-drag`); dragging and docking tabs (drag event changes in 146
  and 148); the app connecting to its own `ws://localhost` server (Local Network Access, 147).
- **Electron 45's own breaking changes, checked, none affecting us (2026-11-10):** sandboxed
  preloads lose Node.js shims (our `src/main/preload.ts` uses only `contextBridge`, `ipcRenderer`,
  `webFrame`), native `EventEmitter` helpers in preloads (unused), `window.open` children (both
  `setWindowOpenHandler`s deny), ASAR file descriptors (`asarUnpack` covers `.node`/`.dll`).
  Re-confirm against the 45.0 section of the breaking-changes page during implementation.
- **Startup performance:** compare `npm run startup-waterfall` before and after.
- **macOS:** no team machine runs macOS 13, and GitHub Actions cannot provide it: its macOS 13
  runner was retired on 2025-12-04 and macOS 14 was scheduled for retirement on 2026-11-02,
  leaving macOS 15 and 26, and its Apple-silicon runners cannot run a VM. So (my call):
  smoke-test on macOS 15 (CI's packages), and, if a team member with an Apple-silicon Mac is
  willing, in a macOS 13 VM there (for example `tart` with Cirrus Labs' `macos-ventura` image, or
  UTM). Otherwise macOS 13 relies on Electron's own support; say so in the PR.

**Regression pass, before merge:** the test team tests a Paratext 10 build made from the
Paratext 10 PR branch, which points `productInfo.json` `coreRepo.branch` at the core PR branch, so
they test the product users get. Core's own packages for the PR come from running
`package-main.yml` by hand (`workflow_dispatch`) on the PR branch; it runs automatically only on
pushes to `main`, `release-prep`, `hotfix-*` and `ai/main`. Fix what the pass finds, then merge.

## Sequencing and merge gate

1. **`checking-assistant` re-link** (step 1). Merge with a merge commit.
2. **Spikes, in parallel with steps 2–3** (my call), before the rest of the core work:
   - **Certificates.** Electron's advisory GHSA-jr5w-w6x2-84p9 (2026-10-22) says the fix "adds the
     same block to both Chromium networking and Node.js `tls`, `https` and `fetch`", patched from
     45.0.0-beta.6, so any stable 45 qualifies. The spike proves it for our app:
     - **Both layers:** PT-4912's "How to Reproduce" (an `https.get` script run with
       `ELECTRON_RUN_AS_NODE=1`, and a minimal app calling `net.fetch`), with the workaround
       removed.
     - **Negative control on the same machine:** the same probe on Electron 39.8.8 without the
       workaround must CONNECT, so a refusal on 45 is Electron's block, not the operating system's
       or an incomplete chain (the two `-aaa-` sites fail for that reason alone, per PT-4912).
       Record the error code per layer.
     - **All eight leaked keys, not one:** the four live test sites only use `EM DV TLS CA - G3B`.
       Serve the researchers' `chains.zip` from a local TLS server (with the test root trusted) to
       cover the other keys.
     - **The cases PT-4912's ADR listed as gaps:** extra roots from `NODE_EXTRA_CA_CERTS` /
       `--use-system-ca`, and a `createProcess.fork` child.
     - If either layer still connects, keep that layer's workaround (its `TODO(PT-3111)`
       re-pointed at a new ticket), ship 45 anyway, and update the ADR entry (my call; the upgrade
       is still worth it for support and the other layer).
   - **`safeStorage` on the packaged Linux snap,** with and without a keyring running. Electron's
     async API picks its Linux provider differently from the sync one; check that
     `getReasonEncryptionIsNotAvailable` (which refuses the `basic_text` backend via
     `getSelectedStorageBackend()`) still stops encryption with a weak fallback key.
3. **Templates** (step 2), then **derived repos** (step 3), `scripture-forge-platform-extensions`
   last.
4. **Core PR** (step 4) developed alongside, kept current by **rebasing onto `main` and
   regenerating the lockfile** rather than merging `main` in.
5. **Regression pass** on the Paratext 10 PR build.
6. **Merge** core, then the Paratext 10 PR straight after, once item 8 is done and the regression
   pass is clean. Item 8's seven work items as of 2026-11-10: PT-4688, PT-4121, PT-4594 Done;
   PT-4126 in Review; PT-4086 and PT-4008 Doing; PT-4812 in Triage, unassigned. **Planning
   assumption:** item 8 lands within one to two weeks of 2026-11-10. If it is not done by the end
   of 2026, the team decides then whether the upgrade waits.

## Telling people

- Release notes: macOS 12 is no longer supported.
- Extension authors: extensions now run on Node.js 24.
- Developers: delete `node_modules/electron` (or reinstall) after pulling the upgrade.

## Risks and watch items

- Chromium findings for 155/156 come from feature lists only (no release notes yet as of
  2026-11-10).
- Electron 46 (next upgrade): `unload` handlers stop running on http(s) pages, which would affect
  the development build's web-view teardown (`web-view.service-shard.ts`); packaged builds load
  from `file://` and are exempt.
- Possible Node.js 24 log warnings from bundled dependencies (`SlowBuffer`, `url.parse`): not
  confirmed; check the packaged app's logs.
- Extensions spawned through `create-process` with `shell: true` and args will log DEP0190.

## Calls made in writing this design (check these)

- The spikes (certificates, with a negative control on Electron 39 and `chains.zip` for all eight
  keys; `safeStorage` on the packaged snap) run before the rest of the core work. If a certificate
  layer fails, keep that layer's workaround and ship 45.
- Paratext 10's own Node.js bump goes with the core merge, not with the other repos.
- The Node.js 22 runtime window in step 3 (extensions built against Node.js 24 types, run on
  Node.js 22 until core merges) is accepted rather than enforced: it lasts about the length of the
  item-8 wait.
- `papi.dataProtection`'s public API stays the same; `shouldReEncrypt` is ignored.
- Going back to an older build after the upgrade is not tested (no shipped extension encrypts).
- The certificate proof uses core's CI packages, plus one manual run on a Paratext 10 build.
- macOS 13: smoke-test on macOS 15, plus a macOS 13 VM on a team Mac if someone can run one;
  otherwise rely on Electron's own support and say so.
- The Paratext 10 PR is tested against the core PR branch and merged straight after core.

## Left to the builder

- Exact patch versions within the ranges above, and whether `engines.node` moves to `>=24`.
- How to make the Electron binary available after install (script vs CI step).
- Whether to adopt `focus({ focusVisible: false })` in `focus.util.ts` or only fix the comment.
- Commit order within the core PR.

## Follow-ups (not in this work)

- After the `checking-assistant` re-link, consider updating the templates' documented approach for
  renamed or unlinked subtrees (`update-from-templates.ts`'s message and the multi-extension
  template README), since it silently skips template changes.
- **File the Electron 46 upgrade ticket now:** Electron 45 is supported only until 2027-04-27
  (tentative, Electron's schedule), so 46 has to land before then or the app is out of support
  again, as it was from May to November 2026. Check 46's bundled Node.js version when filing.
- `papi.dataProtection` and `shouldReEncrypt`: decide whether callers should be able to re-encrypt.

## Sources

- Electron advisory for the eMudhra block: https://github.com/electron/electron/security/advisories/GHSA-jr5w-w6x2-84p9
- Researchers' test sites, `chains.zip`, `impacted-intermediates.json`: https://emudhra.we-have-a-problem.com/
- Electron breaking changes: https://www.electronjs.org/docs/latest/breaking-changes
- Electron release schedule: https://releases.electronjs.org/schedule
- Electron 45 and `electron_wer.dll`: https://www.electronjs.org/blog/electron-45-0, electron-builder
  issue #10395, PR #10428 (released in 26.18.1)
- `safeStorage` async API: https://www.electronjs.org/docs/latest/api/safe-storage
- Node.js 23/24 semver-major changes: `CHANGELOG_V23.md`, `CHANGELOG_V24.md` in nodejs/node
- Chrome release notes 143–154: https://developer.chrome.com/release-notes/
- Nx Node.js compatibility: https://nx.dev/workspace/nx-nodejs-typescript-version-matrix
- GitHub macOS runner retirements: https://github.blog/changelog/2025-09-19-github-actions-macos-13-runner-image-is-closing-down/ and https://github.blog/changelog/2026-10-01-github-actions-macos-14-runner-image-retirement
