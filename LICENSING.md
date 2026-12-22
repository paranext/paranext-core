# Licensing

This repository is **dual-licensed by path**. This file is the authoritative map of which license
applies where. Where a directory contains its own `LICENSE` file, that file governs that directory
and everything beneath it.

Relicensed from MIT to AGPL-3.0-or-later on 2026-08-07. Releases published before that date remain
available under the MIT License they were distributed under; the AGPL applies to this codebase going
forward.

**The source and the distributed binary are licensed separately.** Everything in this file describes
the _source_. The built, distributed Platform.Bible application ships under separate terms — see
"The distributed application" below.

## AGPL-3.0-or-later

The core Platform.Bible application. Full license text: [`LICENSE`](./LICENSE).

| Path                                       | Contents                                    |
| ------------------------------------------ | ------------------------------------------- |
| `src/main/`                                | Electron main process                       |
| `src/renderer/`                            | React UI                                    |
| `src/extension-host/`                      | Extension host and PAPI backend             |
| `src/shared/`, `src/node/`                 | Cross-process shared code                   |
| `c-sharp/`, `c-sharp-tests/`               | .NET data provider                          |
| `extensions/`                              | The extensions bundled with the application |
| `release/app/`                             | Packaged application metadata               |
| `e2e-tests/`, `.erb/`, `tools/`            | Test and build infrastructure               |
| `lib/papi-dts/`                            | Generated PAPI type declarations            |
| `lib/browserslist-config-detect-electron/` | Build-time browserslist configuration       |
| `lib/eslint-plugin-paranext/`              | Lint-time ESLint rules                      |

Anything in this repository not listed under "MIT" below is AGPL-3.0-or-later.

The full AGPL text is checked in more than once: at the repository root, and again in every bundled
extension folder. That duplication is deliberate rather than untidy. An extension folder is an
independently installable unit — `extension.service.ts` loads one from a raw folder or a `.zip`, and
`installExtension` downloads and installs a `.zip` from a URL with no involvement from the rest of
the application — so a folder that travels alone carrying an AGPL declaration and no license text
would state an obligation (section 4: "convey a copy of this License along with the Program")
without discharging it. The root copy travels with the application, not with an extension
redistributed on its own. `stampExtensionLicense` in `extensions/lib/git.util.ts` is what keeps the
copies in step, and `extension-licenses.test.ts` fails if a packaged extension declares a license
but ships no text for it.

It reads `MIT` and an absent field alike as the extension template's untouched default, and stamps
over both. An extension whose MIT is a decision — one publishing a runtime-linked surface, for the
reason the "MIT" section below sets out — says so with `"licenseIsDeliberate": true` beside its
`license` field in `package.json` or `manifest.json`, and is then left alone. Without that field an
intentionally-MIT bundled extension would be relicensed by a routine `update-from-templates` run.

Three of the five packages under `lib/` are AGPL. They are the ones that exist only while an
extension is being built and contribute nothing to what it ships; the "MIT" section below states the
rule that draws that line and applies it package by package. None of the three imposes an obligation
on a third-party extension author:

- **`lib/papi-dts`** is types-only (its `package.json` declares an empty `main` and
  `types: papi.d.ts`). TypeScript erases declaration files at compile time, so no part of it reaches
  a built extension and nothing about it is conveyed onward. It is also generated from the AGPL core
  by `npm run build:types`, so licensing a mechanical derivative of AGPL source as MIT would have
  been ambiguous at best.
- **`lib/browserslist-config-detect-electron`** is a browserslist configuration read by the build; it
  emits no code.
- **`lib/eslint-plugin-paranext`** runs only at lint time; it emits no code.

### What the AGPL adds over the GPL

AGPL section 13 extends the copyleft obligation to network use: if a modified version of this
software is made available to users over a network, those users must be offered the corresponding
source of the modified version. This has no effect on local desktop use of Platform.Bible, but it
does apply to any hosted or server-side deployment derived from this code.

## MIT

The two developer libraries a third-party extension links against at runtime. These stay MIT
deliberately: an extension that links against them takes them under the MIT License, not the AGPL.

**What that means for the extension's own license is for its author to determine.** This document
records the terms of each part of this repository; it does not analyse any particular extension, and
it makes no claim in either direction about whether a given extension incurs AGPL obligations. That
depends on how the extension is built and what else it combines with — see "What a third-party
extension links against" below.

| Package                | Path                        |
| ---------------------- | --------------------------- |
| `platform-bible-react` | `lib/platform-bible-react/` |
| `platform-bible-utils` | `lib/platform-bible-utils/` |

Each carries its own `LICENSE` file containing the MIT text.

### The rule that draws the line

> **MIT if a third-party extension links against the package at runtime — whether webpack bundles it
> in or Platform.Bible supplies it as an external. AGPL-3.0-or-later if the package exists only while
> the extension is being built and the extension never links against it.**

The test is runtime linking, not bundling: an extension that calls into a library is combined with it
either way, and it is that combination — not the mechanics of how the bytes arrive — that would raise
the copyleft question. Applied to the five packages under `lib/`:

| Package                               | License           | Why                                                                         |
| ------------------------------------- | ----------------- | --------------------------------------------------------------------------- |
| `platform-bible-react`                | MIT               | Linked at runtime; webpack bundles it into the extension's own output       |
| `platform-bible-utils`                | MIT               | Linked at runtime; not bundled — supplied by the host as a webpack external |
| `papi-dts`                            | AGPL-3.0-or-later | Types only; declarations are erased at compile time                         |
| `browserslist-config-detect-electron` | AGPL-3.0-or-later | Build-time browserslist configuration; emits nothing                        |
| `eslint-plugin-paranext`              | AGPL-3.0-or-later | Lint-time only; emits nothing                                               |

**The rule keys on whether an extension links against the package at runtime — never on which
`package.json` section declares it.** That distinction is load-bearing, and it is worth stating
plainly because the wrong reading is the intuitive one:

> **A `devDependency` is not evidence that a package stays out of the build.**
>
> `platform-bible-react` was declared under `devDependencies` by every extension in this repository
> while extension source across all of them imported it at runtime and webpack bundled it into each
> one. Anyone applying "it is a `devDependency`, so it is build-time, so it can be AGPL" would have
> relicensed it and made the AGPL viral for third-party extension authors — precisely the outcome
> this carve-out exists to prevent.

Those declarations stay in `devDependencies`, which is what [the code style
guide](.context/standards/Code-Style-Guide.md) asks for — a bundled package is consumed at build
time — and nothing about licensing depends on the section: the notices generator reads what
production source imports, not what a manifest declares (see `adr-notices-derived-from-what-ships`).
Check what the bundler does, not what the manifest says. For extensions that means reading the
`externals` list in `extensions/webpack/webpack.config.base.ts` — it is a fixed list of modules
Platform.Bible supplies at runtime, and **anything not named there is compiled into the extension.**
`platform-bible-utils` is on that list and `platform-bible-react` is not, which is why the two reach
a third-party extension by different routes and arrive at the same answer.

### What a third-party extension links against

The table above covers `lib/`. The `externals` list covers more than `lib/`. What follows is the
factual picture an extension author needs in order to reach their own conclusion; this repository
does not reach one for them.

The facts, which are not in doubt:

- `extensions/webpack/webpack.config.base.ts` names eleven modules as externals — `crypto`,
  `react`, `react/jsx-runtime`, `react-dom`, `react-dom/client`, `@papi/backend`, `@papi/core`,
  `@papi/frontend`, `@papi/frontend/react`, `@sillsdev/scripture` and `platform-bible-utils` — so an
  extension's own bundle contains none of them and every call into them is resolved at runtime. The
  four `@papi/*` entries are the ones the linkage question turns on; the rest are libraries the host
  supplies, which is why the paragraph above reasons from `platform-bible-utils` being on this list.
- They are supplied by `src/extension-host/services/extension.service.ts` through the `require` it
  hands each extension file when it loads it, so that `require('@papi/backend')` returns the host's
  own `papi` object. An extension does not load a copy of a library; it is loaded **by** the host,
  into the host's process, and calls directly into the host's objects.
- `src/extension-host/` is AGPL-3.0-or-later. It is not carved out, and nothing above suggests it
  should be.

So the largest runtime linkage a third-party extension makes is against AGPL code, and it is a
closer coupling than the one the `lib/` carve-out was drawn to address — where the question was a
library compiled into, or supplied to, an extension's own bundle.

That coupling is why the license of Platform.Bible could otherwise reach an extension. So that it
does not, SIL Global and United Bible Societies grant the
[Platform.Bible Extension License Exception](./LICENSE-EXCEPTION.md) — an _additional permission_
under section 7 of the AGPL, of the same kind as the GCC Runtime Library Exception and the Classpath
Exception on OpenJDK.

In short: an extension that talks to Platform.Bible only through the published Extension Interface —
`@papi/*`, `papi-dts`, the JSON-RPC Platform API and the WebView interfaces — may be conveyed under
terms of its author's choosing, notwithstanding what sections 4, 5, 6 and 13 of the AGPL would
otherwise require of it. Being loaded into the host's process does not disqualify an extension; that
is the coupling the exception exists to address. The exception does not cover a work that reaches
past that interface into Platform.Bible's internals, and it changes nothing about Platform.Bible
itself, which remains AGPL-3.0-or-later in full.

**The exception frees an extension author to choose; it does not choose for them.** This project
takes no position on whether an extension should be MIT, AGPL, proprietary, or anything else, and
an extension author remains responsible for the licensing of their own work — including for any
third-party code they incorporate and for obligations arising from anything other than
Platform.Bible. Read [LICENSE-EXCEPTION.md](./LICENSE-EXCEPTION.md) for the operative text; nothing
here is legal advice.

### Moving code across the boundary

The boundary is expressed by directory rather than by per-file headers, and it does **not** follow
`lib/` as a whole — three of the five packages under `lib/` are AGPL. The MIT side is exactly the two
directories in the table above.

**Moving a file into or out of those two directories changes its license.** Code moved out of them
into the AGPL tree becomes AGPL. Code moved _into_ them from the AGPL tree does **not** automatically
become MIT — that is a relicensing act requiring the copyright holders' agreement. Treat any such
move as a licensing decision, not a refactor.

A change that only looks like a build change can cross the same boundary. Adding a runtime import of
`eslint-plugin-paranext` or `browserslist-config-detect-electron` — or of anything else in the AGPL
tree — from extension source would put AGPL code into a third-party extension's distributed output.
That is a licensing decision too.

## The distributed application

**This repository does not distribute a built application.** Its workflows build installers so that
developers and contributors can run and test what the source produces, but nothing is published to
an app store or attached to a public release. The application released to users is **Paratext 10**,
built from this source in the `paranext/paratext-10-studio` repository, and it is that release the
Terms of Service govern.

The invariant is _no binaries attached to public releases_, not _no binaries leave this repository_,
and the difference is worth stating because a reader who reaches the UBS lexical database later in
this section will find these build artifacts and wonder whether they were considered. Three paths
still move installers off the build machine, all of them for development and testing rather than for
users: `publish.yml` uploads the Windows and macOS installers to an access-controlled S3 bucket when
`uploadReleaseAssets` is set, `package-main.yml` uploads per-platform artifacts on pushes to the
long-lived branches, and `test.yml`'s `check packaging` uploads up to one per platform on every push
and pull request, retained for 14 days. Every one of those installers carries the lexical database, so
every one of them relies on the same Paratext permission described later in this section - UBS's
permission runs to **Paratext** specifically - rather than on anything this repository grants. That
is deliberate and in scope; the narrower invariant - that no build of this source is offered to a
public audience as a product - is what the paragraph above states. Releases carry no attachments:
the fourteen that predate this position had theirs removed on 2026-09-09, leaving their tags and
notes intact.

Everything below describes the terms the released application carries; a locally built
`Platform.Bible` binary is the same code under the same terms, not a separate product with its own.

The built application is **not** distributed under the AGPL. It is licensed to the user under the
[Paratext Terms of Service](./TERMS-OF-SERVICE.html), whose section 3.B.1 says so directly: "The final
and built Paratext 10 application is licensed to you solely under these Terms of Service, not under
the GNU Affero General Public License ('AGPL') or any other license." `release/app/package.json`
declares `"license": "SEE LICENSE IN TERMS-OF-SERVICE.html"` — npm's registered form for terms that are
not an SPDX license.

`SEE LICENSE IN <file>` is read relative to the package that declares it, and this one does not
resolve there: `release/app`'s `files` list is `dist`, `node_modules` and `package.json`, so
`TERMS-OF-SERVICE.html` is never inside `app.asar`. It travels through
`electron-builder.json5`'s `extraResources` instead, which places it in the installed `resources/`
directory beside `app.asar` rather than inside it — alongside `LICENSE`, `LICENSING.md`,
`LICENSE-EXCEPTION.md` and `THIRD-PARTY-NOTICES.md`. The declaration names a document the user
actually receives; it just names it from outside the archive that carries the declaration.

The Terms are **not** an installer EULA. Section 1 says they are accepted "by ticking the agreement
box when creating your Paratext account or installing the Paratext client" — and the agreement box
is the Paratext account flow's, not an installer license page. This repository's installers present
no such page: `nsis.license` and the `dmg` license are unset, and a test pins them that way.

This document is what sections 3.B.1 and 3.B.2 mean by the AGPL Components being "identified as such
in the license notices accompanying the Paratext 10 application": the tables above are the
identification.
The same section adds that, except for those components, the rest of the application is proprietary,
and that using or interacting with it over a network does not itself trigger AGPL obligations.

**The application UI names the Terms of Service and no license, deliberately.** The About dialog
shows "License: Paratext Terms of Service" and nothing else — no AGPL identifier, no warranty
disclaimer, no way to open `LICENSE`. AGPL section 5(d) expects an interactive program to keep
displaying appropriate legal notices, but it attaches to conveyance "under the terms of section 4",
and this binary is not conveyed under the AGPL: the copyright holders convey it under the Terms
instead, as section 3.B.1 says. Naming the AGPL in the product would state the opposite of what
3.B.1 establishes. `LICENSE` still ships in `resources/` because the AGPL text has to travel with
the source it governs, and this document ships beside it to say which layer is which.

**A third party who builds and conveys a binary from this source is in a different position.** They
convey under the AGPL, because that is the license they received the source under — so section
5(d)'s notice expectations attach to their build, and satisfying them is theirs to do. Nothing in
this section carries across to them; it describes only how the copyright holders convey their own
work.

This split is lawful only because SIL Global and United Bible Societies control the copyright in the
source (see "Inbound contributions" below); it is the same dual-licensing arrangement used by any
open-core project. Distributing the binary under other terms does not retract anyone's AGPL rights
in the source: the AGPL grant on this repository is irrevocable, and anyone may build and
redistribute their own binary under the AGPL.

That grant covers this repository's code, and not everything the build pulls in beside it. The UBS
lexical database the `platform-lexical-tools` extension downloads is the exception that matters:
portions of that file are © United Bible Societies under no open license, and UBS's permission to
distribute them is to **Paratext** specifically — not to Platform.Bible, and not to anyone building
from this repository. Whoever bundles the database is relying on that Paratext permission, not on
anything this repository grants, however freely the code around it may be redistributed. See
"Third-party content" below.

No dependency obstructs this. `npm run build:third-party-notices` scans both shipped dependency
graphs — the npm packages webpack actually compiled into `dist/` (plus the stylesheet-only packages
Tailwind inlines before webpack runs, and anything `release/app` ships unbundled beside the bundle),
and the full NuGet closure of the .NET data provider, not only its direct `PackageReference`
entries — and fails the build on any strong-copyleft component.
No GPL- or LGPL-only components ship in either graph (`TagLibSharp`, an LGPL-only package in the
NuGet restore graph, is kept out of the output; see below). The only copyleft-adjacent packages that
ship are dual-licensed, and Platform.Bible elects their permissive branch (`jszip` → MIT,
`dompurify` → Apache-2.0, `CsvHelper` → Apache-2.0); the MPL-2.0 packages found (`axe-core`,
`lightningcss`) are build-time only and are not distributed.

Read that as a statement about what those two scans see, which is narrower than "everything the
installer contains". The npm half is derived from what the compiler reports it bundled, so a package
reached only at runtime (a `require` resolved at run time, a native module, anything that never
passes through webpack) is outside it; `.erb/scripts/third-party-notices/shipping-set.ts` sets out
why that source was chosen over a `package.json` closure, and what each of its four inputs covers.
It is also not a claim that nothing copyleft is in the Linux artifact. The snap stages Ubuntu shared libraries inside
itself (`electron-builder.json5` → `snap.stagePackages`), and several are copyleft. The "Linux snap"
table in THIRD-PARTY-NOTICES.md is generated from the stage list and is authoritative for which ones
and under what terms; no enumeration is repeated here. They obstruct nothing: they are unmodified
archive builds, linked dynamically, and both licenses are compatible with AGPL source. But they are
redistributed inside the `.snap`. `assertSnapStagePackagesClassified` reads `snap.stagePackages`
and fails the build on a staged library the policy has not classified, and each library's own Ubuntu
`copyright` file is checked into this repository, hash-pinned, and reproduced verbatim under
"Linux snap" in THIRD-PARTY-NOTICES.md — which `electron-builder.json5` packs into the snap through
`extraResources`, so the notices travel inside the artifact that redistributes the libraries.

### Why `CsvHelper` is taken under Apache-2.0 and not MS-PL

`CsvHelper` declares `MS-PL OR Apache-2.0`, and the two branches are not interchangeable here.
MS-PL is not compatible with the GPL family: its reciprocity terms cannot be satisfied at the same
time as the GPL's, which is why the FSF lists it as a GPL-incompatible free software license.
`CsvHelper` links into `ParanextDataProvider`, whose own source is AGPL-3.0-or-later, so electing
MS-PL would combine GPL-incompatible code into an AGPL tree. Apache-2.0 is explicitly compatible
with GPLv3 and AGPLv3, and it additionally carries an express patent grant that MS-PL's narrower
patent language does not match. The election is recorded as `nuget:CsvHelper` in the `elections`
map in `.erb/scripts/third-party-notices/notices-policy.json`, alongside the npm elections and with
its reasoning written out, and it is rendered into the notices file beside the expression it was
elected from, so the choice is visible in the artifact rather than only in the policy.

Three .NET components carry no SPDX identifier in the notices table, and all three are first-party
rather than unresolved: `ParatextCorePluginInterfaces` ships alongside `ParatextData` and
`ParatextChecks`, and although its nuspec declares no license and its copyright notice reserves all
rights, it is code of the same SIL Global / United Bible Societies team that owns Platform.Bible,
published from a different product release. No third-party disclosure obligation attaches to any of
the three; the notices file records them as proprietary first-party components and lists them so a
reader can map every assembly under `dotnet/` to a row.

Two third-party packages carry a pre-SPDX `<licenseUrl>` rather than an expression, and both are
settled. `Icu4c.Win.Min` resolves ICU 59 and `Microsoft.ICU.ICU4C.Runtime` resolves ICU 72; ICU moved
to the Unicode License Agreement for Data Files and Software (`Unicode-DFS-2016`) at ICU 58 and on to
the Unicode License v3 at ICU 74, so both are under `Unicode-DFS-2016`. For `Icu4c.Win.Min` the text
reproduced is ICU's own LICENSE, checked into this repository from the `release-59-1` tag and
hash-pinned, rather than SPDX's copy of it: that file's first section is the Unicode grant, and the
rest is a "Third-Party Software Licenses" section covering five components ICU redistributes inside
`icudt59.dll` — the pre-58 IBM ICU grant, three word-break dictionaries and the time zone database.
Reproducing only the first section would discharge one obligation and drop four.

### The two Microsoft compatibility shims this project does not ship

`System.Net.Http` 4.3.4 and `System.Net.WebSockets` 4.3.0 are both licensed under the pre-MIT
"MICROSOFT .NET LIBRARY" terms rather than an SPDX expression. Those terms carry an "Excluded
License" clause — you may not "modify or distribute the source code of any Distributable Code so
that any part of it becomes subject to" a license requiring that "the code be disclosed or
distributed in source code form" — which would raise the same AGPL-compatibility question this
section answers for `CsvHelper` above. **Neither package's assembly reaches the publish output, so
the question does not arise.**

Both are netstandard compatibility shims that .NET 10 does not need; the runtime supplies both
types from its shared framework, on every published runtime identifier. Measured on all four
(`linux-x64`, `win-x64`, `osx-x64`, `osx-arm64`), the `System.Net.Http.dll` in the publish output
is the ~1.7–2 MB framework assembly, never the package's ~280 KB netstandard shim.

Neither is in the derived NuGet closure this document is generated from, which reads
`project.assets.json` rather than the publish output. The .NET 10 SDK's `PackageOverrides.txt`
lists `System.Net.Http` 4.3.4 and `System.Net.WebSockets` 4.3.0, so restore prunes both from the
dependency graph. As of `SIL.Core` 18.0.0 no dependency declares `System.Net.Http`; if one does,
restore prunes it, so no reference in `ParanextDataProvider.csproj` is needed to keep it out.

Neither may be referenced for its assets. If a future dependency forces one of these assemblies into
the publish output, the "Excluded License" question has to be answered before it ships.

### TagLibSharp: in the restore graph, kept out of the shipped output

`TagLibSharp` 2.3.0 is licensed `LGPL-2.1-only`. It is a transitive dependency of `SIL.Core` 18,
which uses it only in `SIL.Core.ClearShare.MetadataCore` (image and media file metadata).
`ParanextDataProvider.csproj` references it with `ExcludeAssets="all"`, so no runtime assets ship
and it is not in the derived NuGet closure. It still appears in the NuGet restore graph, for
example in `dotnet list package --include-transitive`. The consequence is that
`MetadataCore` and any other ClearShare metadata API fail at runtime here and must not be called.
Shipping `TagLibSharp` would need the LGPL obligations approved and recorded here first.

Two things follow the binary:

- **Third-party notices.** [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md) and
  [LICENSE](./LICENSE) are packaged into the installer via `electron-builder.json5`
  `extraResources`, and land beside the application. The attribution obligations of the bundled
  MIT/BSD/ISC/Apache dependencies - npm and NuGet alike, since the whole .NET publish directory is
  copied into the packaged app - apply to the binary regardless of the terms it ships under. They
  are installed files; they are deliberately not surfaced in the application UI.

  The committed file covers **this repository's** redistributable closure. A shipped product built
  on paranext-core adds its own dependencies, so it must generate notices covering its full closure;
  this file is an input to that, not a substitute for it. The NuGet closure is resolved across all
  four published runtime identifiers, and the npm closure - the one part of the closure that can
  genuinely differ by platform, since npm installs an optional dependency only where its `os`/`cpu`
  constraints match - is verified on all three CI platforms: regenerated and checked for staleness
  on Linux, and checked against the committed lock's npm entries on Windows and macOS
  (`--verify-shipping-set`; license identification and the NuGet closure do not need re-checking per
  platform - see `adr-notices-derived-from-what-ships`). Regenerate on Linux if any of this drifts,
  or the committed file will not match what CI produces.

  Where a dependency ships no license file of its own but declares an SPDX identifier, the notices
  file reproduces the canonical text of that license, read from the pinned `spdx-license-list`
  dependency and verified against the checksum index committed at
  `.erb/scripts/third-party-notices/spdx-corpus/index.json` (source, version, and a sha256 per
  license — see `.erb/scripts/third-party-notices/corpus.ts`), paired with that dependency's own
  copyright notice and labelled as SPDX's text rather than the package's, since an identifier in a
  table does not discharge "this permission notice shall be included in all copies". The texts
  themselves are not vendored — the full SPDX corpus is 10+ MB for ~600 licenses, of which the
  current shipping set uses about 13 — but reading them stays hermetic: the dependency is resolved
  locally like any other, the generator never opens a socket, and a hash mismatch against the
  committed index fails loudly rather than silently reproducing whatever the dependency now
  contains.

  What the notices cover is derived from what is compiled into the shipped output, never from which
  `package.json` section declares a package (see `adr-notices-derived-from-what-ships`). That means
  **stylesheets count**: webpack resolves a bare specifier in a CSS `@import` through `node_modules`
  and inlines what it finds, so
  `@import '@fontsource-variable/ibm-plex-sans'` embeds a typeface — with its own license — into the
  build. Those imports are scanned alongside JavaScript and TypeScript ones. A package reached only
  from a stylesheet is listed on its own, without its dependency closure: what ships is that
  package's CSS and the assets it references, not the build-time toolchain behind it.

  A dependency the generator cannot clear stops the run: nothing is written, and the failure names
  the package, both signals it read, and the exact policy entry to add. The recognized set is an
  explicit allowlist (`allowed` in `.erb/scripts/third-party-notices/notices-policy.json`), not a
  pattern over what an SPDX identifier looks like, because `Proprietary`, `BUSL-1.1` and
  `CC-BY-NC-4.0` are all well-formed identifiers. Adding a genuinely permissive license to that
  list, or recording a reviewed exception, is the intended response; suppressing it any other way is
  not. A reviewed exception records which license a package's unidentifiable text actually is - so
  the identifier it names is checked against that same allowlist and against the copyleft list, and
  an exception can never admit terms the lists do not. A new identifier has to be added to `allowed`
  first, which is a reviewable line in the policy rather than one buried in a per-package entry.

  Apache-style `NOTICE` files shipped by an npm package are reproduced when that package's own
  license requires it — Apache-2.0 section 4(d) — and otherwise recorded by name rather than
  inlined. Under MIT, BSD and ISC the obligation is to carry the copyright and permission notice,
  which the reproduced license text does; the NOTICE files those packages ship are vendors'
  aggregate notices describing their own dependency closures, which this file does not undertake to
  cover. A NuGet package's NOTICE is read on the same terms, from the same restored package folder
  its LICENSE file comes from: four packages in the current closure ship one, and none of the four
  is under terms that oblige reproducing it — but two NuGet packages in the closure ARE Apache-2.0
  (`CsvHelper` by election, `Microsoft.Extensions.ObjectPool`), so that is a fact about today's
  closure rather than a property of NuGet, and the mechanism that would catch the next one is live
  on both sides. A package's LICENSE file is read as well: a NuGet package's license is classified
  from its nuspec, but the text
  reproduced for it is the file it bundles, because that file carries the copyright notice the
  license obliges to travel with copies. Canonical SPDX text is the fallback for a package that
  bundles none, never a substitute for one that does.

  Regenerate it whenever production dependencies change - the procedure, including the cold-cache
  requirement and the two verification commands, is in the README under
  [Third-party notices](./README.md#third-party-notices). CI never regenerates it; it runs
  `npm run verify:third-party-notices`, which re-derives the set, diffs it against the committed
  `THIRD-PARTY-NOTICES.lock.json` and fails naming what moved - which is also what runs the copyleft
  gate on every pull request. Regeneration is a deliberate local step, so a license text that changed
  under an unchanged `name@version`, which nobody would otherwise re-read, has to be looked at and
  acknowledged rather than silently regenerated away.

  A package that production source imports ships even when it is declared as a `devDependency` —
  the same trap described under "MIT" above, seen from the notices side. Neither build derives what
  it bundles from a `devDependencies`/`dependencies` split: for the app, webpack's `externals` come
  from `release/app/package.json` `dependencies`, which declares none, so nothing is externalized;
  for extensions, `externals` is a fixed list in `extensions/webpack/webpack.config.base.ts`.
  Anything imported from `src/` or `extensions/src/*/src/` and not named in the relevant `externals`
  is compiled into the shipped bundle, and gets a notice on that basis alone — which section of
  `package.json` declares it changes nothing, in either direction. Do NOT move a package to
  `dependencies` to get it a notice: for `lib/*` that move would relicense the package under the
  AGPL and make it viral for third-party extension authors, which is precisely the trap described
  under "MIT" above.

- **An end-user license** embedded in the installers (electron-builder `nsis.license` / `dmg`
  license). No such configuration exists, and none should be added: the agreement box the Terms of
  Service name is the Paratext account flow's, not an installer license page - see "The distributed
  application" above.

## Inbound contributions

Contributions are accepted under the Paratext Contributor License Agreement, whose copyright grant
is broad enough to permit both this relicense and separate terms for the binary: contributors grant
a perpetual, worldwide, irrevocable license to reproduce, prepare derivative works of, **sublicense**,
and distribute their contributions. Sublicensing is the specific right that makes both possible.

## Third-party content

- `.context/research/paratext-manual/` — upstream content under its own MIT license; see
  `LICENSE-upstream.txt` in that directory.
- `.context/research/paratext-9-features/` — describes the closed-source Paratext 9 codebase.
  PT9-derived excerpts are reference material and are not covered by this repository's license.
- `extensions/src/platform-lexical-tools/assets/lexical-db/` — the UBS lexical database, downloaded
  at install time rather than committed, and shipped inside the packaged application. Portions are
  UBS material under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); the remainder
  is © United Bible Societies under no open license, distributable under UBS's permission to
  Paratext and not by Platform.Bible or anyone else. The `LICENSE.md` and `SOURCE.md` downloaded
  beside the database are authoritative for the CC BY-SA portions; note that `SOURCE.md` as
  published upstream states the permission more broadly than this, and the narrower reading here is
  the one to rely on. [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md) carries the attributions
  the CC BY-SA license requires.
- Dependencies retain their own licenses; see
  [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md). Incorporated MIT-licensed code (including the
  `electron-react-boilerplate` foundation this project started from) remains under MIT; the AGPL
  applies to the combined work, and the original MIT notices must be retained.

## Copyright

Copyright © 2017-2026 [SIL Global](https://www.sil.org/) and
[United Bible Societies](https://unitedbiblesocieties.org/).

Individual components have carried narrower attributions, recorded here so they are not lost now
that the per-directory `LICENSE` files hold only the verbatim license text:

| Component                                     | Attribution                                        |
| --------------------------------------------- | -------------------------------------------------- |
| Repository as a whole                         | © 2017-2026 SIL Global and United Bible Societies |
| `lib/papi-dts/`                               | © 2017-2026 SIL Global and United Bible Societies |
| `lib/browserslist-config-detect-electron/`    | © 2017-2026 SIL Global and United Bible Societies |
| `lib/eslint-plugin-paranext/`                 | © 2017-2026 SIL Global and United Bible Societies |
| `extensions/`                                 | © 2022-2026 SIL Global and United Bible Societies |
| `extensions/src/hello-rock3/`                 | © 2023-2026 SIL Global and United Bible Societies |
| `extensions/src/hello-someone/`               | © 2023-2026 SIL Global and United Bible Societies |
| `extensions/src/quick-verse/`                 | © 2023-2026 SIL Global and United Bible Societies |
| `extensions/src/legacy-comment-manager/`      | © 2024-2026 SIL Global and United Bible Societies |
| `extensions/src/paratext-registration/`       | © 2024-2026 SIL Global and United Bible Societies |
| `extensions/src/platform-get-resources/`      | © 2023-2026 SIL Global and United Bible Societies |
| `extensions/src/platform-scripture/`          | © 2023-2026 SIL Global and United Bible Societies |
| `extensions/src/platform-scripture-editor/`   | © 2023-2026 SIL Global and United Bible Societies |
| `extensions/src/platform-lexical-tools/`      | © 2025-2026 SIL Global and United Bible Societies |
| `extensions/src/platform-enhanced-resources/` | © 2026 SIL Global and United Bible Societies      |
