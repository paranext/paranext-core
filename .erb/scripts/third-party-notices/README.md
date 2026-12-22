# Third-party notices generator

Generates `THIRD-PARTY-NOTICES.md` and its lock sidecar `THIRD-PARTY-NOTICES.lock.json` from what
the packaged application actually ships. Both are committed, both ship inside every installer, and
neither is ever edited by hand.

**This file is for maintaining the generator and its policy.** The day-to-day procedure — Ruby
setup, the cold-cache requirement, regenerating, `NOTICES_ACCEPT_SHRINK` — is in the root
[README](../../../README.md#third-party-notices). The reasoning behind the design is
`adr-notices-derived-from-what-ships` and `adr-disclosure-outside-package-graphs` in
[Architecture-Decisions.md](../../../.context/standards/Architecture-Decisions.md); the AGPL/MIT
boundary the document sits beside is [LICENSING.md](../../../LICENSING.md).

## What the document covers, and what it deliberately does not

Attribution obligations attach to the **distributed binary**, so the question is always "is this
redistributed inside an installer?" — never "is it in a `package.json`". A `dependencies` /
`devDependencies` section is not evidence in either direction (bundled dependencies live in
`devDependencies` here by convention; see the
[Code Style Guide](../../../.context/standards/Code-Style-Guide.md)).

Captured, each by an exact mechanism rather than a heuristic:

| What ships                                   | Found by                                                                       |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| npm packages compiled into a bundle          | webpack's own module manifests (`.notices/modules/*.json`)                     |
| npm packages inlined into a prebuilt `lib/*` | the prebuilt-lib scan (vite has already flattened them; webpack sees one file) |
| npm packages reached only from a stylesheet  | the stylesheet leaf scan (Tailwind inlines `@import`/`@plugin` before webpack) |
| npm packages packed unbundled                | `release/app`'s own closure, which is what electron-builder packs              |
| npm packages only another platform installs  | `package-lock.json`, via `platformOnlyPackages`                                |
| NuGet packages                               | the union of the restore closure for all four published runtime identifiers    |
| Third-party files copied into an extension   | the static-asset scan, against `staticAssetNotices`                            |
| Ubuntu libraries staged inside the `.snap`   | `electron-builder.json5`, classified by `snapStagePackages`                    |

### What cross-checks the derivation

The table above is how the set is DERIVED. Every entry in it reads, directly or indirectly, from
what the build reported — so a regression in that reporting shortens the set silently: no row, no
removal in a diff, no failing size check. Three guards read a second source instead, and it is worth
being exact about how far each reaches:

| Guard                       | Second source                                            | Reaches                                 |
| --------------------------- | -------------------------------------------------------- | --------------------------------------- |
| `missingDirectDependencies` | `dependencies` blocks of every first-party manifest      | Declared runtime dependencies only      |
| `missingImportedPackages`   | first-party source, parsed for runtime import specifiers | Any package a `.ts`/`.tsx` file imports |

Packages reached only through a stylesheet `@import` (`tailwindcss`, `tw-animate-css`,
`@fontsource-variable/ibm-plex-sans`) are named in no `.ts` file and so have **no omission guard**.
That gap is bounded and deliberate: an omission guard over _declarations_ cannot work here, because
telling "newly declared, should have shipped, and did not" apart from "newly declared build tool
that ships nothing" needs to know whether the package ships — which is what is being verified. Over
this repository's manifests such a check reports every one of the ~140 build-only
`devDependencies`.

The accurate claim is **"every direct declaration that ships is cross-checked"** — not that a package
cannot ship without getting a row. The majority of the set is transitive (about 160 of ~218 rows),
reachable by no manifest-reading or source-reading approach at all. What guards those is the
byte-comparison against the committed document and lock, which catches a **regression** in an
existing row rather than the **omission** of a new one. The three guards above are what cover
omission, and only for what this repository itself declares or imports.

An itemized external extension (see "Downstream products") adds checks of its own, run against its
checkout's module manifests with the same machinery and the same reasoning:

- **The extensions' source folders.** The stylesheet scan and the import check read each
  extension's source and nothing else: each workspace's `src` (`src/<extension>/src`) when the
  checkout's root `package.json` declares `workspaces` (paranext-multi-extension-template's layout),
  or the checkout's own `src/` when it declares none (paranext-extension-template's layout, where
  `src/main.ts` is the extension).
- **Production manifests only.** A manifest written by a development build is refused, because the
  installer packs production zips and a development graph can differ.
- **Non-empty manifests, with one exception.** As for this repository's own bundles, an empty module
  list is refused. The exception is `extension-web-view` in a checkout with no `*.web-view.tsx`
  file: its web-view build has no entries, so its empty list is accepted. Where such a file exists,
  an empty list is still refused, and an empty `extension-main` list always is.
- **The core-folder check.** The checkout's web views compile code from this repository through a
  `file:` link. Every package folder a module belongs to under this repository must be one of this
  repository's own shipping-set folders, so the packages are listed from this repository's set
  rather than guessed at.
- **Three minimums.** `minimumPackages.own`, `.core` and `.stylesheet` floor the checkout's own
  packages, the package folders from this repository that its bundles reach, and the packages
  reached through a stylesheet. A short count means the manifests or the stylesheet scan missed part
  of the build.
- **The import check.** Every package the extensions' source folders (above) import must be in a
  bundle or be one the platform itself provides (`platform-provided.ts`). Files outside those
  folders are not read.
- **The pointer check** (`license-pointers.ts`). A minifier's license comment
  (`For license information please see x.LICENSE.txt`) must name a file that ships beside the
  script, in this build's output and in every external extension zip. It runs for `--verify-shipping-set` and the full run, not for
  `--verify-document`. `--verify-shipping-set` checks only the zips this platform packs; the full
  run checks every platform's.

Deliberately **not** covered, each for a stated reason:

- **Anything that only exists while building or linting.** It is not in the binary.
- **First-party workspace packages.** A `file:` range links to code this repository owns.
- **.NET framework packages** (`runtime.*`, and packages superseded into the shared framework).
  Their payload belongs to the .NET runtime, which the document covers as a whole in prose.
- **Electron itself**, which ships its own notices inside the packaged app — described in prose.
- **Declared dependencies that reach no bundle.** These need an explicit `unbundledDependencies`
  entry; silence is not accepted, because a missing row looks identical to a package that was
  dropped.
- **UI surfacing.** The notices ship as installed files and are not shown in the application. That
  is a decision, not an oversight.

## When the build blocks: which instrument

The generator fails closed. A package it cannot clear stops the run, nothing is written, and the
message names both signals it read plus the exact JSON to paste. Every instrument below lives in
[`notices-policy.json`](./notices-policy.json), each behind a `*Note` field describing it.

| Situation                                                                           | Instrument                | What the entry must establish                                                                        |
| ----------------------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------- |
| Package offers a **choice** of licenses (`MIT OR GPL-3.0-or-later`)                 | `elections`               | Which branch this project takes, and why. The elected id must be on `allowed`, off `copyleft`.       |
| License **text cannot be identified**, and you have read it yourself                | `exceptions`              | What is actually in that file, a reviewer, a date. Pinned to one text hash; `version` is provenance. |
| Package's own metadata **establishes nothing** (legacy `<licenseUrl>`, proprietary) | `overrides`               | The terms that apply. Free text must set `nonSpdx`, which records that nothing checked it.           |
| Package publishes its terms at a **URL** and bundles no copy                        | `licenseTexts`            | The text, checked in under `vendored-texts/`, hash-pinned and attributed to its source.              |
| Package ships **no readable license file** at all                                   | `copyrightNotices`        | The notice read from that package's own license file by whatever route it publishes one.             |
| A third-party file was added under any tree an installer copies verbatim            | `staticAssetNotices`      | Why it is there, plus a `sha256` (or `notTracked` if it is fetched at install time).                 |
| A **native library** is copied out of the build machine beside the executable       | `copiedPlatformLibraries` | Which platforms copy it, what copies it, and the identifiers whose texts discharge the notice.       |
| A library was added to `snap.stagePackages`                                         | `snapStagePackages`       | `copyleft`, `permissive`, or `not-established`. Guessing a specific license is worse than the gap.   |
| A declared `dependencies` entry reaches no bundle                                   | `unbundledDependencies`   | Why nothing this repository ships contains it.                                                       |
| A package ships only in another platform's installer                                | `platformOnlyPackages`    | Nothing beyond the name; CI's other legs fail if it is wrong.                                        |
| A third-party program is redistributed as a separate executable                     | `separatePrograms`        | Reviewer, date, why it is aggregation, where the source is, and per-platform evidence in the tree.   |
| An extension zip is packed from another repository                                  | `externalExtensions`      | `itemized: false` and why; the document names the omission.                                          |

An **allowed license this project has simply never met** is not a per-package problem: add the
identifier to `allowed`, which is one reviewable line, rather than admitting it invisibly through a
per-package entry.

Any entry above that records an identifier the policy could not previously reach — a new `allowed`
line, but equally an `exceptions`, `elections` or SPDX `overrides` entry — also needs the canonical
text for it in the corpus index, or the document renders an empty license block for it:

```bash
npm run build:third-party-notices:corpus   # then commit spdx-corpus/index.json with the policy
```

`corpus-texts.test.ts` fails until you do, so this cannot be forgotten silently.

### Choosing between `exceptions` and `overrides`

They answer different questions and are not interchangeable:

- An **exception** says "there IS a license text here, I read it, and this is what it grants". It
  requires a text to pin to, and it may not override a text that positively identifies as copyleft —
  an exception records what an _unidentifiable_ text is, and that text is not unidentifiable.
- An **override** says "this package's own metadata establishes nothing". It applies only where
  nothing parseable is declared and no text identified. It may carry an `openQuestion` it does not
  settle, which is reported on every run without blocking.

Neither is bounded by a test over the committed policy — the bounds are in the mechanism, because a
data-level test cannot cover an entry added in the same pull request as the change it accompanies.

## Notes that do not block, and how to clear each

A run prints notes alongside its result. None of them fails the build; all of them mean something.
Leaving one standing indefinitely is how the next reader learns to skim past the one that matters.

**"N policy entr(ies) matched no package in this run"** — a recorded determination about a package
that has since left the shipping set. It decided nothing this run, and it would silently start
deciding again the moment that name came back. Delete the entry. Nothing is lost by deleting it: if
the package returns, the gate blocks and asks for the determination again, which is the point.

**"N curated override(s) record a question that has not been answered"** — an `openQuestion`. This
one is not clearable by editing the policy: the field exists so the pipeline says out loud that a
licensing question is open, and deleting it without answering the question is the exact failure the
field was added to prevent. It closes one of two ways — someone with the standing to decide answers
it, in which case record the determination in the entry's `reason` and in
[LICENSING.md](../../../LICENSING.md) and then drop `openQuestion`; or the dependency stops shipping,
in which case the whole entry goes.

**"N stylesheet specifier(s) resolve to no installed package"** — the stylesheet scan found
something shaped like a package reference that resolves against no `node_modules`. Check which it
is before doing anything. A genuinely missing CSS-only package (a pruned font, lockfile-vs-tree
drift in CI) is what the note exists to catch, and the artifact is short until it is installed. A
specifier that names first-party source belongs in `firstPartyStylesheetSpecifier`'s discount
instead — never in the policy, which has no instrument for "not a package at all".

## Governance

There is no named owner; the team maintains this. That is why the failure messages are self-service
and why every escape instrument is pinned.

- Adding an `exceptions` entry, an `overrides` entry, or an identifier to `allowed` is a **code
  review** question, not a build one. The gate treats a new entry exactly like any other.
- `reviewer` is the email of whoever read the package's license file; `date` is the day they read
  it, not the day the template was pasted.
- An exception is pinned to one text hash, so the block returns the moment the package changes its
  license text — and the entry has to be reviewed again. `version` records what the determination
  was read against; it does not gate.
- An exception recording a conjunction records `copyrightByOperand`, so each operand's canonical
  text is credited to the holder that grants it rather than to whichever notice the package's
  license file states first. Copy each notice from the pinned file whole lines at a time, never
  across a blank line, and separate several with `; `; credit every notice the file states, even
  one for code the package does not ship today. An operand with no key is printed as having no
  notice, and `{}` says that of every operand. A notice the license file does not state - `pako`'s
  zlib notices, in `lib/zlib/README` - may be copied from a file listed in `creditFiles`. The gate
  compares each credit with those files' lines and refuses one it does not find. It does not judge
  which lines are notices, so whether a credit is the whole notice, the right operand's, and
  complete is the reviewer's call. The field is refused on a single identifier, where it would
  never print.
- Only one `exceptions` entry per package. Re-review edits the entry in place; appending a second
  leaves the stale one in force, and `loadPolicy` refuses the file.

## Downstream products

A repository that builds a product from this source (Paratext 10, from
`paranext/paratext-10-studio`) runs this generator inside its patched clone with
`NOTICES_POLICY_OVERLAY` naming its own policy file. The overlay merges over the committed policy
(`mergePolicies` in `policy.ts`): lists union, keyed tables merge with a collision refused, so an
overlay adds determinations and never replaces one. It also carries the `product` block, which
names the product in the document's prose and is checked against `electron-builder.json5`'s
`productName`, and the two tables this repository ships empty: `separatePrograms` and
`externalExtensions`. The downstream repository commits the pair the run writes and verifies it
with the same `--verify-shipping-set` and `--verify` checks this repository runs.

The `product` block also carries a `licenseDocument` — the terms the PRODUCT is licensed under,
which are rarely this repository's `LICENSING.md` and are reached by no link that resolves in both
places. So the document NAMES the file rather than linking it, and `product.ts` refuses a name the
packaging config does not copy into `resources/`:

```jsonc
"licenseDocument": {
  "label": "the Paratext Terms of Service",
  "file": "TERMS-OF-SERVICE.html",       // must be one the installer carries
  "href": "https://registry.paratext.org/terms"   // optional; the shipped file is authoritative
}
```

`__fixtures__/overlay/policy.json` is a worked example of the whole shape, and `overlay.test.ts`
drives the real `loadPolicy` over it — the one place core reads an overlay off disk.

### Itemizing an extension built alongside the product

An `externalExtensions` entry for a zip built elsewhere says `"itemized": false` and a `reason`; the
document records the omission. An extension repository that is checked out beside the product build
can be itemized instead. The overlay then needs two things: an entry naming the checkout, and an
`externalExtensionCheckouts` entry under that name saying where the checkout is.

```jsonc
"externalExtensions": {
  "my-extension": {
    "itemized": true,
    "sourceCheckout": "my-extensions",
    "reason": "Built in the my-extensions repository and itemized from its checkout."
  }
},
"externalExtensionCheckouts": {
  "my-extensions": {
    "path": "../my-extensions",
    "minimumPackages": { "own": 15, "core": 80, "stylesheet": 3 }
  }
}
```

- `sourceCheckout` is the name of an `externalExtensionCheckouts` entry, and that name is what the
  checkout is listed and reported under: the document's heading for its extensions and every
  message about it. Several entries may name one checkout.
- A checkout's `path` resolves against the overlay's folder whenever an overlay is selected - even
  for an entry the base policy file declares - and against the base policy file's folder when none
  is. It must name an existing folder, and two checkout entries may not resolve to the same one.
- `reason` is required, itemized or not. An itemized entry's reason is reproduced under its
  checkout's listing, so it is where to state what the itemization does not cover.
- All three minimums are required. Set each a little under what the checkout yields today, so a
  shrinking read fails the run instead of passing as a shorter list.
- `"itemized": true` with no `sourceCheckout`, `"itemized": false` with one, a `sourceCheckout`
  naming no `externalExtensionCheckouts` entry, and a checkout entry no itemized entry names are all
  refused.

The checkout's own webpack build has to write the stamped module manifests under
`.notices/modules/` (`extension-main.json` and `extension-web-view.json`). The extension templates'
`prebuild` and `prebuild:production` scripts do this, so the repository must be packaged with
`npm run package` (which runs `prebuild:production`) before the generator runs. The generator then
merges the checkout's packages into the npm set; its rows are keyed like any other.

## Module map

| File                             | Answers                                                                          |
| -------------------------------- | -------------------------------------------------------------------------------- |
| `main.ts`                        | Entry point and wiring; `--verify`, `--verify-document`, `--verify-shipping-set` |
| `shipping-set.ts`                | Which npm packages ship, from the build rather than from manifests               |
| `nuget-set.ts`                   | Which NuGet packages ship, unioned across all four runtime identifiers           |
| `static-assets.ts`               | Third-party files copied verbatim into an installer, from any tree it packs      |
| `identify.ts`, `detect.rb`       | What a license text on disk is, per `licensee`                                   |
| `declared.ts`                    | What a manifest declares, per `spdx-expression-parse`                            |
| `policy.ts`                      | Reconciles those two signals into one verdict per package                        |
| `report.ts`                      | The block message, and the paste-ready remedy for it                             |
| `render.ts`                      | The document itself, including the prose sections nothing can scan               |
| `lock.ts`                        | The sidecar, and every drift comparison against it                               |
| `corpus.ts`                      | Canonical SPDX texts, checksum-verified against a pinned `spdx-license-list`     |
| `build-corpus-index.ts`          | Writes that checksum index, for the identifiers the policy can reach and no more |
| `product.ts`                     | Reads `electron-builder.json5`; checks an overlay's `product` block against it   |
| `separate-programs.ts`           | Third-party programs redistributed as separate executables, and their evidence   |
| `external-extensions.ts`         | Extension zips packed from other repositories: omissions, and named checkouts    |
| `external-extension-packages.ts` | The packages an itemized checkout's bundles ship, with its guards                |
| `read-external-listings.ts`      | Reads a notices document's extension listings back, for `npm run audit:shipped`  |
| `license-pointers.ts`            | Refuses a `.LICENSE.txt` pointer whose file does not ship                        |
| `platform-provided.ts`           | Packages the platform supplies to extensions at run time                         |

## Changing the generator

- **Every collector needs a floor.** An empty read is indistinguishable from "nothing ships", and
  reads downstream as a true-sounding claim. `NPM_MIN_PACKAGES`, `DOTNET_MIN_PACKAGES` and
  `SNAP_MIN_STAGE_PACKAGES` exist for that; a new collector needs its own.
- **No verdict path may permit from an absence of information.** Every admission is an allowlist.
- **Adding a production webpack bundle** means registering `EmitShippedModulesPlugin` in its config
  and adding it to `REQUIRED_BUNDLES`. `derived-invariants.test.ts` fails if you do one and not the
  other; a bundle with neither would emit no manifest, require none, and silently shorten the
  document.
- **CI never regenerates, only verifies.** `--verify` re-derives everything and byte-compares
  against the committed pair without writing; regeneration is a deliberate act on a developer's
  Linux machine, whose diff a human reads before committing.
- **A new gate belongs where the release path will run it.** `--verify-shipping-set` is the only
  notices check the release workflows run, and `--verify-document` is a hash compare of two
  committed files — so a gate added to `buildReport` alone runs on the Linux `--verify` leg and
  nowhere else. Put one whose inputs are committed files in `assertCommittedPolicyGates` (`main.ts`),
  which both paths call; put one that reads the build or a directory on the shipping-set path
  explicitly, scoped to what that platform packages, as `assertExternalExtensionsRecorded` is.
- **The extension listings are read back.** `npm run audit:shipped` takes a downstream product's
  rendered notices and reads the "Extensions packed from other repositories" section with
  `read-external-listings.ts`. The listings travel in that document because it is the one the
  product already ships and hash-checks against its lock. So a wording change in `render.ts` changes
  what the reader accepts. The reader renders what it read and compares it to the original lines,
  so a mismatch makes the audit report every zip in the document as not covered, under the one
  subject "the extension zips Studio's notices describe", never as clean.
