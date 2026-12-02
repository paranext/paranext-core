# Electron 45 / Node.js 24 Upgrade Implementation Plan

> **Frozen record — historical, temporary. Do not execute.** The implementation plan for the
> Electron 39.8.8 → 45 / Node.js 22 → 24 upgrade (PT-3111, November 2026), kept only as a worked
> example for [Electron-Upgrade-Guide.md](../standards/Electron-Upgrade-Guide.md) while that guide
> matures. Every task is done or recorded in its PR; unticked boxes are not open work. Another
> upgrade writes its own plan from the guide. This document is not updated.
> TODO(PT-5118): delete this file once the Electron 46 upgrade has followed the guide end to end.

**Goal:** Move Paratext 10 from Electron 39.8.8 (Node.js 22) to Electron 45 (Node.js 24) across every repo that builds or runs its code, and delete the PT-4912 leaked-certificate workaround once Electron 45 is proven to block the certificates itself.

**Architecture:** Seven repos change, each in its own PR, in a fixed order: re-link `checking-assistant` → both templates → derived repos → core + Paratext 10 together. Two throwaway spikes (certificates, `safeStorage` on the snap) run before the core code work. Core is one PR; Paratext 10's patch update is tested against the core PR branch and merged straight after core.

**Tech Stack:** Electron 45.x, Node.js 24.22.x, electron-builder 26.18.1+ (pinned exactly), Vitest, Playwright, git subtree, Volta.

**Spec:** `.context/designs/2026-11-10-electron-upgrade-design.md` (frozen record, approved 2026-11-10). Read it before starting; this plan does not repeat its reasoning.

## Status (as of 2026-12-01)

The upgrade has shipped to `main`. Tasks 1–5 and 9–17 were tracked in their PRs rather than by ticking the steps below, so their boxes stay unticked; each PR is the record.

| Task | Record |
| --- | --- |
| 1. Re-link `checking-assistant` | paratext-assistant #379, merged 2026-11-10 |
| 2. Certificate spike | PT-3111 comment of 2026-11-09, plus #3018's "Verified" (packaged Windows build and snap) |
| 3. `safeStorage` on the snap | #3018's "Verified": snap keyring connected, disconnected and locked; rollback both ways on Windows and Linux |
| 4–5. Templates | paranext-extension-template #165, paranext-multi-extension-template #100, merged 2026-11-20 |
| 6. Derived repos | #229, #390, #122 merged 2026-11-23; platform-bible-sample-extensions #70 merged 2026-11-24 (merge commit, no subtree lines). #122's merge commit (`3321e9c`) carried both extensions' subtree lines, which would reset them on the next update; paratext-bible-extensions #123 re-anchored them, merged 2026-11-30 (`976b0ccd0bb`, no subtree lines), recorded on PT-5115 |
| 7. scripture-editors | paranext/scripture-editors#61, merged 2026-11-24 |
| 8. scripture-forge | out of scope; sillsdev/scripture-forge-platform-extensions#42, merged 2026-11-24 (merge commit, no subtree lines) |
| 8b. `engines.node` | paranext-core #3059, merged 2026-11-26 (`faa6bfabc25`); TJ's review found two more repos on Node.js 22, moved by paranext-extension-sneeze-board #23 (a template update; squash-merged 2026-11-30 by mistake, then `main` got a revert and a real merge of the branch, `5b9bbe1772`, on 2026-12-01) and paratext-biblical-terms-extension #64 (merged 2026-12-01) |
| 9–15. Core | paranext-core #3018, merged 2026-11-19 (`eecbd19893f`); `typecheck:e2e` follow-up #3046 |
| 16. Paratext 10 | paratext-10-studio #246, merged 2026-11-20 (`e3d566b`) |
| 17. Regression pass | done before the merge; its EBUSY finding is fixed in #3018, the rest are known issues (Task 18 Step 1) or follow-ups (Task 19) |
| 18. Merge | done; the macOS 12 release-note line for studio 0.5.0 is handed off as a Design Feedback Intake idea (2026-11-24) |
| 18b. Core template update | #3050 merged 2026-11-23, follow-ups #3054; process captured in #3051 (the `update-from-templates` skill and a Git-Guide section), merged 2026-12-01; the jira-creation skill's code-name search fix found along the way is #3057, merged 2026-11-30 |
| 19. Follow-ups | Step 1 done (PT-5118, PT-5119, PT-5120; the webpack path check is already PT-4447; the renamed-subtree docs are paranext-multi-extension-template #103, merged 2026-11-26); Step 2 (close out PT-3111) once the open PRs merge |

What these lessons generalize to: [Electron-Upgrade-Guide.md](../standards/Electron-Upgrade-Guide.md).

## Global Constraints

- Electron: latest 45.x (45.2.3 as of 2026-11-04), pinned exactly (no `^`), and no lower than 45.2.2 — the first 45.x to bundle Node.js 24.22.2 (45.0.0 bundles 24.22.0; 45.1.0–45.2.1 bundle 24.22.1). Not 46, not a 46 beta.
- Node.js: the version the pinned Electron bundles (24.22.2 for 45.2.2 and 45.2.3), in every `volta.node`. If the pinned Electron patch changes its Node.js, every `volta.node` (core, both templates, the derived repos, `scripture-editors`, `paratext-10-studio`) follows.
- `@types/node`: `^24` everywhere it is declared.
- electron-builder: `26.18.1` or a later 26.x, **exact pin, no `^`**. Not 27.
- macOS 13 is the minimum; macOS 12 support is dropped.
- Template-history PRs (step 1, template merges, `update-from-templates`) merge with a **merge commit, never squash**. The core upgrade PR has no template merges, so it squashes as usual; core's later template-update PR (Task 18b) is a template-history PR.
- **Order (decided 2026-11-12, after Katherine's review of the multi-extension template PR #100):** core upgrade PR first, then the template PRs (#165, #100), then core's template-update PR, then the derived repos. Core moving first means the extension host already runs Node.js 24 before any extension gets Node.js 24 types, so nothing type-checks against features the runtime lacks. Derived repos' *releases* wait for a Paratext 10 build that ships Electron 45.
- Core merges only after post-release item 8 is done **and** the test team's regression pass on the PR build is clean; Paratext 10's PR merges straight after core.
- Out of scope: Electron 46, electron-builder 27, PT-4525, the npm-audit sweep. (`paranext-extension-sneeze-board` and `paratext-biblical-terms-extension` started out of scope; after TJ's review of #3059 found them installing core on Node.js 22, Ira brought them in for the Node.js 24 move only: #23 and #64.)
- Commits: author Ira; end commit messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push only when Ira says so. One commit per branch until review, except that template merge and subtree commits stay as they are (template-update PRs only).
- Comments added to code are forward-facing only (`.claude/rules/code-quality/forward-facing-comments.md`).

## Review Focus

1. **A user upgrading with values encrypted under Electron 39** — they must still decrypt (Task 11 test `decrypts ciphertext produced by the synchronous API`; Task 15 manual check on packaged builds).
2. **Linux with no keyring (`basic_text`)** — encryption must still be refused unless `ALLOW_BASIC_TEXT_KEYRING=true`, now that the async API picks its own provider (Task 11 tests; Task 3 spike).
3. **A fresh clone or a dev pulling the upgrade without deleting `node_modules/electron`** — `npm start` and e2e must still find an Electron 45 binary (Task 10 Step 3).
4. **The test sites refused for the wrong reason** (OS block, incomplete chain) — the negative control on Electron 39 must connect (Task 2).
5. **A template update silently skipping `checking-assistant`** — the second `git subtree pull` must report "already at" (Task 1).

---

## Part A — `paratext-assistant`: re-link `checking-assistant` (first)

Not part of PT-3111: found while investigating it, and done first on its own. Its branch, PR title
and commit messages do not use the PT-3111 key.

### Task 1: Re-link `src/checking-assistant` to the extension template

Repo: `paratext-assistant`, branch `relink-checking-assistant-subtree` from `main`. Design § "Step 1".

**Files:**
- History only (marker commit + merge); then `src/checking-assistant/package.json`, `src/checking-assistant/webpack/webpack.config.base.ts`, `src/checking-assistant/.github/workflows/lint.yml`, `src/checking-assistant/.github/workflows/publish.yml`; delete `src/checking-assistant/package-lock.json`.

**Interfaces:**
- Produces: a merge commit whose second parent carries `git-subtree-dir: src/checking-assistant` / `git-subtree-split: 5f44a9d8e18908374962a482f74d2cc76270f91c`, so Task 6's `update-from-templates` finds the folder.

- [ ] **Step 1:** Confirm the premise still holds: `git subtree pull --prefix src/checking-assistant paranext-extension-template main --squash` (after adding the remote, see Step 2) fails with "can't squash-merge: 'src/checking-assistant' was never added". If it does not fail, stop and report.
- [ ] **Step 2:** Run the design's command block (remote `paranext-extension-template`, matching `SINGLE_TEMPLATE_NAME` in `lib/git.util.ts`; parentless marker from `5f44a9d^{tree}`; `git merge -s ours --no-ff --allow-unrelated-histories`).
- [ ] **Step 3:** Verify: `git diff HEAD~1 HEAD` prints nothing.
- [ ] **Step 4:** Run `git subtree pull --prefix src/checking-assistant paranext-extension-template main --squash`. Expected: a squash commit `changes from 5f44a9d..<template head>` and conflicts only in `package.json`, `webpack/webpack.config.base.ts`, and modify/delete on `package-lock.json`. Any file outside `src/checking-assistant` changing is a failure.
- [ ] **Step 5:** Resolve: `package.json` keeps the extension's `platform-bible-utils` path and takes the template's `@sillsdev/scripture` bump; `webpack.config.base.ts` hunk by hunk, keeping the extension's own edits; `git rm src/checking-assistant/package-lock.json`. Commit the merge.
- [ ] **Step 6:** Verify durability: the same `git subtree pull` again prints `Subtree is already at commit <template head>`.
- [ ] **Step 7:** Format, build and test the repo per its README (`npm ci`, `npm run build`, `npm test` at the root); all exit 0.
- [ ] **Step 8:** Write the PR body: the marker changes no files and records `5f44a9d` as the last synced template commit for the new folder; **merge with a merge commit, not squash**. Open the PR when Ira says to push.

## Part B — Spikes (throwaway; run alongside Parts C–D, before Part E's code tasks)

### Task 2: Certificate spike — prove Electron 45 refuses the leaked certificates

Throwaway branch of core; nothing merges. Design § "Sequencing" item 2.

**Files:**
- Create (throwaway, under the job/scratch folder, not the repo): `https-probe.js`, a minimal Electron app `net-fetch-probe/main.js`, and a local TLS server script serving `chains.zip` chains.

- [ ] **Step 1:** On core with `electron` 45.x installed and the workaround call sites in `main.ts` / `extension-host.ts` removed, run PT-4912's "How to Reproduce" against the four `we-have-a-problem.com` test sites: `ELECTRON_RUN_AS_NODE=1 <electron binary> https-probe.js` (Node.js layer) and the `net.fetch` app (Chromium layer). Expected: every site REFUSED in both layers; github.com, registry.paratext.org, example.com return 200. Record each error code.
- [ ] **Step 2:** Negative control on the same machine: the same two probes with Electron 39.8.8 and no workaround. Expected: `dv-g3b-emudhra` and `dv-g3b-noct-emudhra` CONNECT. If they do not, the refusal in Step 1 proves nothing; stop and report.
- [ ] **Step 3:** Download `chains.zip` from https://emudhra.we-have-a-problem.com/, serve each leaked intermediate's chain from a local TLS server with the test root added via `NODE_EXTRA_CA_CERTS` (Node.js layer) and trusted for the Chromium probe. Expected on 45: all eight leaked keys refused; on 39: connected.
- [ ] **Step 4:** Repeat Step 1 with `NODE_EXTRA_CA_CERTS` pointing at a bundle containing `AAA Certificate Services` and with `--use-system-ca`, and once from a child started with `child_process.fork`. Expected: refused.
- [ ] **Step 5:** Post the results on PT-3111 as a comment (table: layer × site/key × 39 vs 45 × error code). If any layer connects on 45, follow the design's fallback (keep that layer's workaround, `TODO(PT-3111)` re-pointed at a new ticket) and tell Ira before Task 13.

### Task 3: `safeStorage` spike on the packaged Linux snap

Throwaway. Needs Task 11's code on a branch and a packaged snap from that branch's CI (`package-main.yml` via `workflow_dispatch`).

- [ ] **Step 1:** On a Ubuntu 22.04 desktop (VMware VM) with GNOME keyring running: install the snap, connect `dot-<snap>`, and from `hello-rock3` (dev build) or a debugger session in the packaged app, encrypt and decrypt a string through `papi.dataProtection`. Expected: round trip succeeds; `getSelectedStorageBackend()` reports a keyring backend.
- [ ] **Step 2:** Same with no keyring service running. Expected: `isEncryptionAvailable()` resolves `false` and `encryptString` rejects with the "No keyring service…" message; with `ALLOW_BASIC_TEXT_KEYRING=true` it succeeds.
- [ ] **Step 3:** Post the results on PT-3111. If Step 2 encrypts without a keyring and without the variable, stop and tell Ira (the design's anti-goal).

## Prerequisite (found during Part C) — core lockfile fix

The templates' and derived repos' CI installs paranext-core `main` with `npm ci --ignore-scripts`
on **their own** Node.js. Once they move to Node.js 24 (npm 11), npm 11 rejects four nested entries
in core's lockfile that don't satisfy their workspace's declared range (npm 10 tolerates them), so
their lint jobs fail. The design's assumption that "Node.js 24 handles core's current Node.js 22
setup" does not hold for this step.

- Branch `pt-3111-fix-stale-lockfile-entries` in core: regenerate `package-lock.json` with npm 10
  (`npm install --package-lock-only --ignore-scripts`) after dropping the four nested entries; no
  version changes. Verify `npm ci --ignore-scripts` under both npm 10 and npm 11 (set each Node.js
  explicitly; Volta switches per directory), plus core's typecheck, lint, `build:extensions` and
  `npm test`.
- Merge it before the template PRs; then re-run their CI. (Done: paranext-core #3005, merged
  2026-11-10.)
- **Follow-up PR (PT-3111 key), from Katherine's review of #3005:** delete the two remaining
  out-of-range nested entries (`extensions/src/platform-enhanced-resources/node_modules/` —
  `eslint-plugin-react-hooks` 4.6.2 vs `^5.0.0`, `tailwindcss` 3.4.19 vs `^4.0.0`), then run npm
  10's `npm install --package-lock-only --ignore-scripts` (it prunes the ~19 entries only those two
  kept alive; no version changes); declare `postcss-load-config` as a root devDependency
  (`postcss.config.ts` imports its `Config` type); add `npm ls --all --package-lock-only` after
  "Install packages" in `.github/workflows/test.yml` (offline, same result on npm 10 and 11);
  reword the two test comments that cite `lucide-react` 0.475.0 (`lock.test.ts`,
  `shipping-set.test.ts`). Commit message recipe: "delete the stale keys by hand, then npm 10
  `npm install --package-lock-only --ignore-scripts`; npm 11's regeneration bumps root versions, so
  don't use it". Not needed to unblock the templates. Until core itself moves to Node.js 24,
  any core PR made with npm 10 can reintroduce entries npm 11 rejects; watch for red template or
  derived-repo CI at the "Install core dependencies" step. (Done: paranext-core #3009, merged
  2026-11-12, touching `package.json`, `package-lock.json`, `.github/workflows/test.yml` and the
  two notices tests.)

## Part C — Extension templates (after Task 1 and the core lockfile fix)

### Task 4: `paranext-extension-template` Node.js 24

**Files:** Modify `package.json` (`volta.node`, `@types/node`), `package-lock.json`.

- [ ] **Step 1:** Set `volta.node` to the Global Constraints value and `@types/node` to `^24`; run `npm install` under that Node.js.
- [ ] **Step 2:** Run `npm run lint` and `npm run build` (with core `main` checked out beside it, as CI does). Expected: exit 0.
- [ ] **Step 3:** Commit; PR merges normally (the template's own history).

### Task 5: `paranext-multi-extension-template` Node.js 24

Same steps as Task 4 for this repo.

## Part D — Derived repos (after core's upgrade PR and the template PRs merge, Task 18; their releases wait for a Paratext 10 build with Electron 45)

### Task 6: `paratext-bible-internal-extensions`, `paratext-assistant`, `paratext-bible-extensions`, `platform-bible-sample-extensions`

One PR per repo, in that order.

_(Done through `update-from-templates`: paratext-bible-internal-extensions #229, paratext-assistant #390 and paratext-bible-extensions #122 merged on 2026-11-23 with merge commits, and platform-bible-sample-extensions #70 on 2026-11-24. #70's review found theme-selector reading `theme` inside its own initializer, which throws under the es2022 target (fixed in `9d18a16`); a parser scan of core and the other repos found no other such case. #122's merge commit carried its extensions' subtree lines; paratext-bible-extensions #123 re-anchors them.)_

- [x] **Step 1:** Merge the multi-extension template (`git merge template/main`, per `.context/standards/Git-Guide.md` § "Merging Template Changes into an Extension"), then run `npm run update-from-templates`. Expected: every subtree listed in the design's step-3 table updates; none reports "never added" (in `paratext-assistant`, this proves Task 1 held).
- [x] **Step 2:** Confirm every `volta.node` in the repo equals the Global Constraints value and every `@types/node` is `^24`: `git grep -nE '"node": "|"@types/node"' -- '*package.json'`.
- [x] **Step 3:** `npm ci`, `npm run lint`, `npm run build`, `npm test` under Node.js 24; all exit 0.
- [x] **Step 4:** Commit; PR body says **merge with a merge commit, not squash**.

### Task 7: `scripture-editors` Node.js 24 (hand edit)

**Files:** Modify `package.json` (`volta.node`, `@types/node` `^22.19.17` → `^24`), `pnpm-lock.yaml`.

Only the root `package.json` needs editing: its 8 workspace packages' `volta` blocks all `"extends": "../../package.json"`, and CI reads `node-version-file: "package.json"` (checked 2026-11-24). Branch `pt-3111-node-24`.

- [x] **Step 1:** Edit both pins; `pnpm install` under Node.js 24. _(2026-11-24: `@types/node` `^24.19.2`, matching core and the templates; `volta.node` 24.22.2; `pnpm install` with pnpm 10.31.0 exit 0.)_
- [x] **Step 2:** Run the repo's build and tests (`pnpm nx run-many -t build test` or its documented equivalent). Expected: exit 0. Nx 22.6.5 declares no `engines`, Vite 7.3.6 allows `>=22.12.0` and Vitest 4.1.4 `>=24`; this step is the proof. _(2026-11-24, Windows, all projects: prettier, format, lint, typecheck, test, build and the committed-output check all exit 0. pnpm also moved 10.31.0 → 10.34.9, the newest 10.x CI already installs; checks re-run and pass. The platform demo (`nx dev platform`) runs under the new pins.)_
- [x] **Step 3:** Commit; PR. Note in the body that core receives this only through `platform-yalc`. _(paranext/scripture-editors#61, one commit `3bc29d126`, squash-merged 2026-11-24 as `f2d573b80`.)_

### Task 8 (last, may be skipped): `scripture-forge-platform-extensions`

Same as Task 6, after confirming with Ira that it is still in scope.

_(Out of scope, since the repo isn't used; updated anyway as the `update-from-templates` skill's last test: sillsdev/scripture-forge-platform-extensions#42, review answered with no code change, merged 2026-11-24 with a merge commit carrying no subtree lines.)_

### Task 8b (core): raise `engines.node` once every consumer is on Node.js 24

The core upgrade PR leaves root `package.json` `engines.node` at `>=22.18.0` on purpose: the derived repos install core in CI, and while they still run Node.js 22, a higher floor adds engine warnings, or failures where engine checks are strict.

- [x] **Step 1:** Confirm every derived repo's PR from Tasks 6–8 has merged and its CI runs Node.js 24. _(2026-11-25: #229, #390, #122, #70 and #42 merged. paratext-bible-internal-extensions, paratext-assistant, paratext-bible-extensions, platform-bible-sample-extensions, paratext-10-studio and both templates pin `volta.node` 24.22.2 on `main`, and every CI workflow reads it from `package.json` (`node-version-file` or `volta.node`).)_
- [x] **Step 2:** In core, raise `engines.node` to `>=24`; `npm install` to update `package-lock.json`; `npm run typecheck`, `npm run lint`, `npm test`; PR. _(paranext-core#3059, opened 2026-11-25, `be7ddc70cf6`: one line each in `package.json` and the lockfile; typecheck, lint, format, `npm test` with all 10 workspaces, and `dotnet test` pass under Node.js 24.22.2.)_

## Part E — Core PR (one branch, one PR)

Branch from `main`. Keep it current by rebasing onto `main` and regenerating `package-lock.json`, never by merging `main` in.

### Task 9 (core): versions and packaging

**Files:** Modify `package.json`, `package-lock.json`, the 12 `package.json` files with `@types/node`, `extensions/src/platform-enhanced-resources/package.json`; replace `patches/app-builder-lib+26.7.0+002+rename-gnome-platform-plug.patch` and `patches/electron-log+5.4.1.patch` with versions for the new packages.

- [ ] **Step 1:** Record the baseline: `npm run startup-waterfall` output on `main` (for Task 15).
- [ ] **Step 2:** Delete `node_modules/electron`.
- [ ] **Step 3: Apply the templates' Node.js 24 changes to core's extensions by hand, exactly as the templates have them** (Tasks 4–5's PRs, still open), so core's later template update (Task 18b) merges cleanly: `@types/node` `^24.19.2` (the templates' exact range string) in `extensions/package.json` and every `extensions/src/*/package.json` that declares it. Keep core's arrangement: the extensions take their Node.js pin from the root via `"extends": "../../package.json"`, so don't add `volta` to them, and remove `volta.node` from `platform-enhanced-resources`. Matching the templates' PR diffs exactly keeps Task 18b quiet, but it isn't critical: a difference only becomes a merge conflict there.
- [ ] **Step 3b:** In core's root `package.json`: `electron` latest 45.x (exact); `volta.node` to its Node.js; `@types/node` `^24`; `electron-builder` exact `26.18.1` (or later 26.x); `electron-updater` `^6.8`; `electron-log` latest 5.4.x; `@electron/rebuild` `~4.2`; `@electron/notarize` `^3.1.2`; `node-abi`, `electron-to-chromium`, `browserslist` to latest. Then confirm every `@types/node` is `^24`: `git grep -nE '"@types/node"' -- '*package.json'`.
- [ ] **Step 4:** `npm install`; regenerate both patches with `npx patch-package <package>` after re-applying their changes by hand to the new versions; delete the old patch files.
- [ ] **Step 5:** `npm run build` and `npm run package` (Windows locally). Expected: exit 0; the unpacked Windows build contains `<executable name>_wer.dll`, not `electron_wer.dll`.
- [ ] **Step 6:** Commit.

### Task 10 (core): Electron binary available after install

**Files:** Modify `package.json` (`postinstall:build`) and/or `.github/workflows/test.yml`, `package-main.yml`, `publish.yml`.

- [ ] **Step 1:** Reproduce: fresh clone, `npm ci`, then `npm start` and `npm run test:e2e:smoke`. Record whether the Electron binary exists under `node_modules/electron/dist` and whether both launch.
- [ ] **Step 2:** If missing, read `node_modules/electron/package.json` (`bin`, `scripts`) for the 45.x download entry point and call it from `postinstall:build` (or a CI step). Builder's call which.
- [ ] **Step 3:** Repeat Step 1 twice: fresh clone, and an existing clone with `node_modules/electron` deleted. Expected: both launch.
- [ ] **Step 4:** Commit.

### Task 11 (core): `safeStorage` async in the data-protection service

**Files:**
- Modify: `src/main/services/data-protection.service-host.ts`
- Create: `src/main/services/__tests__/data-protection.service-host.test.ts`

**Interfaces:**
- Consumes: `IDataProtectionService` (`@shared/models/data-protection.service-model`), unchanged: `isEncryptionAvailable(): Promise<boolean>`, `encryptString(text: string): Promise<string>` (base64), `decryptString(encryptedText: string): Promise<string>`.
- Produces: no new exports. Tests reach the service through `startDataProtectionService()` with `networkObjectService.set` mocked to capture the object.

- [ ] **Step 1: Write the failing tests.** `vi.mock('electron')` with a fake `safeStorage` exposing `getSelectedStorageBackend`, `setUsePlainTextEncryption`, `isAsyncEncryptionAvailable`, `encryptStringAsync`, `decryptStringAsync`, and the old sync methods as spies that throw if called. Tests:
  - `encryptString uses encryptStringAsync and returns base64` — `encryptStringAsync` resolves `Buffer.from('cipher')`; expect `'Y2lwaGVy'`.
  - `decryptString uses decryptStringAsync and returns its result` — resolves `{ result: 'plain', shouldReEncrypt: false }`; expect `'plain'`.
  - `decrypts ciphertext produced by the synchronous API` — base64 of a known buffer is passed to `decryptStringAsync` as that exact `Buffer`.
  - `logs a warning when shouldReEncrypt is true` — resolves `{ result: 'plain', shouldReEncrypt: true }`; expect `'plain'` and one `logger.warn` call.
  - `isEncryptionAvailable is false on Linux with basic_text and no ALLOW_BASIC_TEXT_KEYRING` — stub `process.platform` `'linux'`, backend `'basic_text'`; expect `false`, and `encryptString` rejects with a message containing `No keyring service`.
  - `ALLOW_BASIC_TEXT_KEYRING=true allows basic_text` — expect `setUsePlainTextEncryption(true)` called and `isEncryptionAvailable()` `true`.
  - `isEncryptionAvailable is false when isAsyncEncryptionAvailable resolves false` (non-Linux).
  - `no synchronous safeStorage encrypt/decrypt/isEncryptionAvailable is called` across all of the above.
- [ ] **Step 2:** Run `npx vitest run src/main/services/__tests__/data-protection.service-host.test.ts`. Expected: FAIL (sync methods called).
- [ ] **Step 3:** In `data-protection.service-host.ts`, make `getReasonEncryptionIsNotAvailable` async (`Promise<string | undefined>`), using `await safeStorage.isAsyncEncryptionAvailable()`; `encryptString` uses `encryptStringAsync`; `decryptString` uses `decryptStringAsync` and returns `.result`, calling `logger.warn` (from `@shared/services/logger.service`) when `shouldReEncrypt` is true. Keep the Linux `basic_text` branch and its message unchanged.
- [ ] **Step 4:** Run the test file. Expected: PASS. Then `npm run typecheck`. Expected: exit 0, and `git diff lib/papi-dts/papi.d.ts` empty.
- [ ] **Step 5:** Commit.

### Task 12 (core): e2e clipboard and DEP0190 spawns

**Files:**
- Modify: `e2e-tests/fixtures/no-unasked-edits.body.ts`, `e2e-tests/tests/isolated/scripture-editor/clipboard-usfm-round-trip.spec.ts`, `.erb/configs/webpack.config.renderer.dev.ts`, `e2e-tests/global-setup.ts`.

- [ ] **Step 1:** Run `npm run typecheck:e2e`. Expected: FAIL on `readHTML` and `clipboard.write({ text, html })`.
- [ ] **Step 2:** Make the `electronApp.evaluate` callbacks async and await `readText()`; get HTML from `(await clipboard.read())` items via `getType('text/html')`; write with `clipboard.write([new ClipboardItem({ 'text/plain': …, 'text/html': … })])`. Leave calls that return `readText()` / `writeText()` directly as they are.
- [ ] **Step 3:** Replace each `spawn('npm', [...args], { shell: true, … })` with one that passes no args array alongside `shell: true` (single command string, or no `shell` and `npm.cmd` on Windows). Builder's call which.
- [ ] **Step 4:** `npm run typecheck:e2e` exit 0; run `clipboard-usfm-round-trip.spec.ts` and the no-unasked-edits spec alone; PASS. `npm start` prints no `DEP0190` warning.
- [ ] **Step 5:** Commit.

### Task 13 (core): remove the PT-4912 workaround

Only after Task 2 shows both layers refuse. If a layer failed, remove only the other layer's code and follow the design's fallback.

**Files:**
- Delete: `src/node/utils/leaked-certificates.util.ts`, `src/node/utils/leaked-certificates.util.test.ts`, `src/node/utils/leaked-certificates.test-utils.ts`, `src/main/services/leaked-certificate-check.util.ts`, `src/main/services/__tests__/leaked-certificate-check.util.test.ts`.
- Modify: `src/main/main.ts` (imports and calls of `distrustLeakedCertificateRootsInNode`, `registerLeakedCertificateCheck`), `src/extension-host/extension-host.ts`, `.context/standards/Architecture-Decisions.md` (`adr-leaked-emudhra-certificates-blocked-in-app` → Status: Superseded, with one line naming the Electron 45 upgrade and advisory GHSA-jr5w-w6x2-84p9).

- [ ] **Step 1:** Delete and edit as above.
- [ ] **Step 2:** `git grep -n "PT-3111\|leaked-certificate\|distrustLeakedCertificateRootsInNode\|registerLeakedCertificateCheck" -- src` returns nothing.
- [ ] **Step 3:** `npm run typecheck`, `npm run lint`, `npm run test:core -- --run`: exit 0.
- [ ] **Step 4:** Commit.

### Task 14 (core): stale references

**Files:** `lib/platform-bible-react/src/utils/focus.util.ts` (+ `dist/` if source changes), any doc hits.

- [ ] **Step 1:** Fix the "Electron 39 bundles 142" comment in `focus.util.ts` (or adopt `focus({ focusVisible: false })` — builder's call; if source behaviour changes, its tests must cover it). Run `npm run build:pbr` and commit `dist/`.
- [ ] **Step 2:** `git grep -nE "Electron 39|Node(\.js)? 22"` outside frozen records and `node_modules`; update each live statement.
- [ ] **Step 3:** Commit.

### Task 14b (core): extension-host `fetch` under Node.js 24

Found 2026-11-12 while checking `papi.fetch` (not in the design). `activateExtensions` in `extension.service.ts` deletes `globalThis.Function` before extensions activate. Node.js 24's bundled undici loads its modules on first use, and `lib/web/webidl` reads the global `Function` as it loads, so on Electron 45 every `fetch` in the extension host after activation throws `ReferenceError: Function is not defined` — every extension's `papi.fetch`, core's own extension-host `fetch` calls, and constructing `Headers`/`Request`/`Response`/`FormData`. Electron 39 (Node.js 22) is unaffected. The main process and web views are unaffected.

**Files:** `src/extension-host/services/extension.service.ts`; a new helper module for the "remove code-from-string globals" step, plus its test.

- [ ] **Step 1:** Move the `eval`/`Function` deletion into a helper that first constructs one `Headers` (loads undici, no network), then deletes them. Comment why the warm-up must stay before the deletion.
- [ ] **Step 2:** Test in a child Node.js process (the test runner's own process already has undici loaded, so an in-process test cannot fail): after the helper, `fetch('data:,x')`, `new Request(…)` and `new FormData()` succeed; a control that deletes `Function` without the warm-up fails, so the test cannot pass by accident. Sweep other globals the extension host could load lazily after the deletion (e.g. `WebSocket`, `EventSource`) and cover any that fail.
- [ ] **Step 3:** In the running app, a throwaway extension loaded with `--extensions` (relative path on Windows; it needs a `package.json` with `main`) calls `papi.fetch` on the PT-4912 test sites and the legitimate sites: test sites refused, legitimate sites 200.
- [ ] **Step 4:** typecheck, lint, test:core exit 0; amend into the upgrade commit. The PR body calls this out, since it touches the extension sandbox.

### Task 14c (core): what else the Node.js 24 / Electron 45 upgrade breaks

Task 14b showed that the unit and e2e tests can pass while a whole API is broken at runtime. This task looks for more of that before the full verification.

- [ ] **Step 1 — log comparison:** run the same scripted session on `origin/main` (Electron 39) and on the branch, each from a clean `dev-appdata`, with `NODE_OPTIONS=--trace-deprecation` so Node.js deprecation warnings carry a stack: start, open a project in the Scripture editor, type and undo an edit, run Find, open Get Resources, open the Comments tab, open Settings, quit. Collect the main, renderer, extension-host and .NET logs; strip timestamps, IDs and durations; diff the `warn`/`error` lines and anything containing `Deprecat`, `DEP0`, `ExperimentalWarning`, `ReferenceError`, `TypeError` or `is not defined`. Every line new on the branch is fixed, or explained in the ledger.
- [ ] **Step 2 — release-notes sweep:** read the semver-major lists in the Node.js 23.0.0 and 24.0.0 release notes and the Node.js 24 deprecations page. For each removed or runtime-deprecated API, grep `src`, `extensions/src`, `lib`, `.erb` and `e2e-tests` for its call shape (grep-safety-net rule: match the call, not an expected spelling), and list each hit with its verdict.
- [ ] **Step 3 — processes the log run does not reach:** a child process from `createProcess.fork` and a worker thread each start and exchange a message on Node.js 24; the extension host's restart path (reload extensions) runs without new errors.
- [ ] **Step 4:** fix in the upgrade commit what the upgrade broke; file a ticket (duplicate check first) for anything pre-existing or out of scope; record each finding and verdict in the ledger, and summarise them in the PR body.

### Task 15 (core): verification before the PR is ready

- [ ] **Step 1:** `npm run typecheck`, `npm run lint`, `dotnet test c-sharp-tests/`: each exit 0 (check the exit code, not the tail of the log).
- [ ] **Step 2:** `npm test`: exit 0, **and** the log shows a run for each of the ten workspaces with a `test` script listed in the design (`platform-bible-utils`, `platform-bible-react`, `eslint-plugin-paranext`, `legacy-comment-manager`, `platform-scripture-editor`, `platform-enhanced-resources`, `paratext-registration`, `platform-scripture`, `platform-get-resources`, `platform-lexical-tools`). If `platform-bible-react`'s Storybook project cannot start locally, run its `unit` project and note it.
- [ ] **Step 3:** Full e2e suite (`npm run test:e2e:all`, `--workers=1`, then failures alone). If launches fail in ways that point at Playwright, bump `@playwright/test` to a release supporting Chromium 156 and re-run.
- [ ] **Step 4:** Push the branch (on Ira's say-so); CI `test.yml` green on `windows-latest`, `macos-15`, `ubuntu-22.04`. Run `package-main.yml` by hand on the branch for packages.
- [ ] **Step 5:** Manual checks from the design's "How we know it works", on those packages: `probe.js` (Windows, snap, macOS 15) — test sites refused, legitimate sites 200, no "Distrusted"/"Refused the certificate" log lines; `papi.fetch` from the extension host (Task 14b's probe extension, on the packaged build too) and web-view fetch; encrypted values from Electron 39 decrypt on each OS; Linux title bar on VMware and WSL against PT-3111 comment 28777; window drag, tab drag/dock, `ws://localhost`; `startup-waterfall` vs Task 9's baseline; macOS 13 VM if available. Re-read the 45.0 section of Electron's breaking-changes page and confirm the design's "checked, none affecting us" list still holds.
- [ ] **Step 6:** Write the PR body (review-paratext summary, Jira links, AI-assisted line per `pr-body-conventions`): include "delete `node_modules/electron` after pulling", the macOS 12 drop, rollback (revert this squash commit and the Paratext 10 PR together; values encrypted after the upgrade may not decrypt after a revert), and Task 2's results.
- [ ] **Step 7:** Close the gaps in PR #3018's body (checked 2026-11-13 against the review and flag lists): add the macOS 12 drop; add the certificate results, not only the gaps (Node.js layer refuses all four test sites on the packaged Windows build and the snap, `papi.fetch` refuses them from an extension in the packaged app, legitimate sites connect); add one line each for the hands-on checks and the startup timing (no regression); add `npx playwright install` to the after-pulling list (Playwright 1.65 needs `chromium_headless_shell-1254`, or `platform-bible-react`'s browser tests run nothing locally) and tick that open finding.

## Part F — Paratext 10, regression pass, merge

### Task 16: `paratext-10-studio` PR

**Files:** `package.json` (`volta.node`, `@types/node` `^20` → `^24`), `productInfo.json` (`coreRepo.branch` → core PR branch, temporarily), `repo-patches/paranext-core.patch`, and the `app-builder-lib` `+001+mercurial-snap-parts` patch inside it.

- [ ] **Step 1:** Point `coreRepo.branch` at the core PR branch; bump the pins.
- [ ] **Step 2:** Rebase `repo-patches/paranext-core.patch` onto the core PR branch and regenerate the `app-builder-lib` patch for the new version.
- [ ] **Step 3:** CI builds Windows, macOS and snap packages. Expected: green. Run `probe.js` once by hand on one packaged build.
- [ ] **Step 4:** Hand that build to the test team for the regression pass (Task 17).
- [ ] **Step 4b:** Encrypted values (deferred from Task 15 Step 5: core has no production `papi.dataProtection` caller, Paratext 10's extensions may): values a Paratext 10 extension encrypted on the current release (Electron 39) still decrypt on this build, on Windows, macOS and the snap.
- [ ] **Step 5:** Before merging: set `coreRepo.branch` back to `main`.

### Task 17: Regression pass

- [ ] **Step 1:** Test team runs its regression suite on Task 16's build. Each failure gets a fix commit on the core or Paratext 10 PR (no squashing of reviewed commits; new commits on top).
- [ ] **Step 2:** Pass is clean.

### Task 18: Merge

- [x] **Step 1:** Confirm item 8's work items are Done (PT-4126, PT-4594, PT-4086, PT-4688, PT-4121): all Done as of 2026-11-18. PT-4008, an editor change with no tie to this upgrade, was taken out of the gate on 2026-11-18 (Ira). PT-4812 (Power-mode "Paste as plain text" with a footnote) was taken out on 2026-11-19, after Roopa confirmed it behaves the same on Pkg 265 as on 0.4.0; it stays a known issue.
- [x] **Step 1b:** Settle the rollback question PR #3018 raises: do values encrypted with Electron 45's async `safeStorage` still decrypt on Electron 39? (Encrypt with the packaged branch build, decrypt with main's, through a test extension; Windows, plus a Linux keyring.) If not, say so in the rollback note. _(Yes, both ways, on Windows (DPAPI, `v10`) and Linux (GNOME keyring, `v11`), as recorded in #3018's Verified section; macOS not tested.)_
- [x] **Step 2:** Merge core (squash; it contains no template merges). Re-run the Paratext 10 PR's CI against core's merge commit; when green, merge it immediately. _(2026-11-20: core #3018 merged as `eecbd19893f`; Paratext 10 #246 merged as `e3d566b` after its notices were regenerated for core #3014 and Package run 44637012756 passed. Core `main`'s `typecheck:e2e` broke where #3018's Playwright 1.65 met #3027's trace code; fixed by #3046 (`58926989b22`).)_
- [x] **Step 3:** Merge the template PRs (#165, #100). Their CI installs core `main`, now on Node.js 24. _(Both merged 2026-11-20.)_
- [x] **Step 4:** Announce: release notes (macOS 12 dropped), extension authors (Node.js 24 — plus the lesson from the extension-host fetch fix: the extension sandbox deletes `globalThis.Function` before extensions activate, so a module that reads `Function` as it loads breaks in the extension host, as Node.js 24's undici did; test a new dependency inside the extension host, not only in plain Node.js), developers (delete `node_modules/electron`, then `npm i`; Node.js 24 / npm 11; `npx playwright install` for Playwright 1.65's browsers). _(Developers and extension authors: posted in `#platform-changes` on 2026-11-24, including the macOS 12 drop; not a breaking change, as no declared API changed. The macOS 12 line belongs in the notes of studio 0.5.0, the first regular release from `main` after 0.4.1 (0.4.1 is a cherry-pick round without Electron 45). Paratext 10's release notes have no place for it yet, so it was handed off on 2026-11-24 as an idea on the Design Feedback Intake page; nothing more can be done from here.)_

### Task 18b: core's template-update PR (after the template PRs merge)

Branch from core `main`. Records the template history for the changes Task 9 Step 3 applied by hand.

_(Done: core #3050 merged 2026-11-23 with a merge commit; its comment follow-ups, from Katherine's post-merge review, merged as #3054 on 2026-11-24. The process is captured as the `update-from-templates` skill and a Git-Guide section in #3051, open with auto-merge (squash) on. The derived repos' template updates are tracked on PT-3111.)_

- [x] **Step 1:** `cd extensions && npm run update-from-templates` (`extensions/lib/update-from-templates.ts`): it subtree-pulls the multi-extension template into `extensions/`, then the single extension template into each `extensions/src/*` subtree.
- [x] **Step 2:** Resolve any conflicts. Conflicts are expected where Task 9's hand edits (or core #3008's) differ textually from the templates, and they're fine as long as the resolution changes nothing functional: the resolved files should behave the same as core `main`. Review every remaining file change and call out anything functional in the PR body. Keep `"extends"` in the volta block: the templates set `"node"` there, and core's `extensions/package.json` and every `extensions/src/*/package.json` (including `platform-enhanced-resources`) extend the root volta config instead.
- [x] **Step 3:** `npm run typecheck`, `npm run lint`, `npm test` (check the 10 workspace runs): all exit 0.
- [x] **Step 4:** Commit; PR body says **merge with a merge commit, not squash**.

### Task 19: Follow-ups

- [x] **Step 1:** Search PT Jira for duplicates first, then file: the Electron 46 upgrade (Electron 45 end of life 2027-04-27; check 46's Node.js version); `papi.dataProtection` re-encryption (`shouldReEncrypt`); updating the templates' documented approach for renamed subtrees (`update-from-templates.ts` message + multi-extension template README); and, found in Task 14c (no duplicate as of 2026-11-12, JQL on `webpack.config.base` / `react-refresh` / worktree + renderer + excluded), the process-boundary rule in `.erb/configs/webpack.config.base.ts` matching path substrings (`main/`, `node/`, `client/`, `renderer/`, `extension-host/`), so a checkout whose folder name ends in one of those words (e.g. `paranext-core-main`) gets a renderer without `react-refresh` and a white window in dev and e2e — it should match on the path relative to the repo root; and, found in Task 15, the `enhanced-resources` e2e project fails in setup on `main` as well as on Electron 45 (`cell-reorder.spec.ts` `beforeEach`: `Cannot read properties of null (reading 'evaluate')`, as of 2026-11-12) — not covered by PT-5012, which is the isolated suite only; and `multi-window.spec.ts` "quitting with two windows open runs the shutdown tasks exactly once" fails intermittently on `main` as well as Electron 45 (2 of 5 repeats each, 2026-11-13): a shutdown task logs `Could not read platform.interfaceMode` — not in PT-5012's list; and, optionally (from PR #3018's review), a shared e2e clipboard helper (`readClipboardHtml` / `writeClipboard` in `e2e-tests/fixtures/helpers.ts`) for the HTML read and ClipboardItem write duplicated in `no-unasked-edits.body.ts` and `clipboard-usfm-round-trip.spec.ts`; and, from Roopa's Windows extension re-run on Package run 44230565026 (2026-11-19): an extension zip held by another process as it was added is loaded but not watched afterwards, so overwriting it in place while the app runs goes unnoticed until restart — low priority, only if in-place updates should work (re-watch once the file is released, with backoff; no duplicate as of 2026-11-19, JQL on EBUSY / extension zip / watch); and extension test TC39, where a user setting reads 10 instead of the saved 15 after Reload Extensions, with `Cannot perform 'get' on a proxy that has been revoked` in the log — fails on 0.4.0 and 0.4.0-rc.1 too, so it predates this upgrade; already tracked as PT-4807 (core services keep a dead extension-host provider after `platform.restartExtensionHost`), per Roopa on 2026-11-19, so nothing to file.
  _(Done 2026-11-24, after a duplicate search: filed PT-5118 (Electron 46; it bundles Node.js 26, stable planned 2027-01-05), PT-5119 (`shouldReEncrypt`) and PT-5120 (held extension zip), and recorded them on PT-3111. Not filed, already resolved on `main`: the `enhanced-resources` setup failure (PT-5014 removed that Playwright project; the spec's remaining failures are PT-5075), the `multi-window.spec.ts` flake (fixed in #3002 under PT-5012: the test matched the renderer's harmless `Could not read platform.interfaceMode` warning; it now matches only the shutdown path's `…; skipping`), and the clipboard helper (already in `fixtures/helpers.ts`). The renamed-subtree docs (sized small) are paranext/paranext-multi-extension-template#103, opened 2026-11-24. The webpack path check (small to medium, about a day) is already PT-4447, found by a fresh search on 2026-11-24.)_
- [ ] **Step 2:** Update PT-3111 with links to every PR and the spike results; move it to review.
